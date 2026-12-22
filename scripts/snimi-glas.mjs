// Pravi snimke svih tekstova srpskim glasom i stavlja ih u public/glas.
//   npm run snimi-glas -- --proba   samo butna kost, da čuješ kako zvuči
//   npm run snimi-glas              sve što još nije snimljeno ili se promenilo
//   npm run snimi-glas -- --odgovori  isto to, i još ponuđeni odgovori uz pitanja
//   npm run snimi-glas -- --stanje  samo koliko je potrošeno ovog meseca i koliko fali
// Ključ se čita iz .env.local (vidi .env.example). Može da se prekine i pokrene ponovo, nastavlja gde je stalo.
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, unlinkSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { skelet } from '../src/sadrzaj/skelet.ts'
import { misici } from '../src/sadrzaj/misici.ts'
import { organi } from '../src/sadrzaj/organi.ts'
import { trcanje } from '../src/sadrzaj/rad.ts'
import { pitanjaSkelet } from '../src/sadrzaj/pitanja/skelet.ts'
import { pitanjaMisici } from '../src/sadrzaj/pitanja/misici.ts'
import { pitanjaOrgani } from '../src/sadrzaj/pitanja/organi.ts'
import { BROJEVI, KRATKA_PITANJA, NIJE_TO, ODLICNO, oznakaSnimka, POHVALA } from '../src/izgovor.ts'

const GLASOVI = { nastavnica: 'sr-Latn-RS-SophieNeural', nastavnik: 'sr-Latn-RS-NicholasNeural' }
const izlaz = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'glas')
const proba = process.argv.includes('--proba')
const saOdgovorima = process.argv.includes('--odgovori')
const samoStanje = process.argv.includes('--stanje')
const { AZURE_SPEECH_KEY: kljuc, AZURE_SPEECH_REGION: region, AZURE_SPEECH_URL } = process.env

// Azure portal ne prikazuje uvek broj znakova, pa ga skripta vodi sama. Broji se ceo zahtev zajedno sa
// oznakama, dakle najviše što Azure može da naplati. Pravi broj je zato verovatno manji.
const LIMIT = 500_000
const STANI_NA = 480_000
const dnevnik = join(izlaz, '..', '..', '.glas-potrosnja.local')
const mesec = new Date().toISOString().slice(0, 7)
const potrosnja = existsSync(dnevnik) ? JSON.parse(readFileSync(dnevnik, 'utf8')) : {}
potrosnja[mesec] ??= 0
const broj = (n) => n.toLocaleString('sr-Latn-RS')
const stanje = () => `Ovog meseca potrošeno najviše ${broj(potrosnja[mesec])} od ${broj(LIMIT)} besplatnih znakova.`

if (!samoStanje && (!kljuc || !region)) {
  console.error('Nedostaje ključ. Kopiraj .env.example u .env.local i upiši AZURE_SPEECH_KEY i AZURE_SPEECH_REGION.')
  process.exit(1)
}
const adresa = AZURE_SPEECH_URL ?? `https://${region}.tts.speech.microsoft.com/cognitiveservices/v1`

const pitanja = { ...pitanjaSkelet, ...pitanjaMisici, ...pitanjaOrgani }
const tekstovi = new Set([POHVALA, ODLICNO, NIJE_TO, ...Object.values(KRATKA_PITANJA)])
const odgovori = new Set(proba ? [] : BROJEVI)
for (const d of [...skelet, ...misici, ...organi]) {
  if (proba && d.id !== 'femur') continue
  for (const nivo of ['osnovna', 'srednja']) {
    tekstovi.add(d[nivo])
    if (trcanje[d.id]) tekstovi.add(trcanje[d.id][nivo])
    const [pitanje, tacan, netacan1, netacan2, objasnjenje] = pitanja[d.id][nivo]
    tekstovi.add(pitanje).add(objasnjenje)
    odgovori.add(tacan).add(netacan1).add(netacan2)
  }
  odgovori.add(d.grupa)
  if (/^\d+$/.test(d.broj)) odgovori.add(d.broj)
}

const cekaj = (ms) => new Promise((r) => setTimeout(r, ms))
const xml = (s) => s.replace(/[<>&'"]/g, (c) => `&#${c.charCodeAt(0)};`)

const zahtev = (tekst, glas) =>
  `<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xml:lang="sr-Latn-RS"><voice name="${glas}"><prosody rate="-6%">${xml(tekst)}</prosody></voice></speak>`

async function snimi(tekst, glas) {
  const telo = zahtev(tekst, glas)
  if (potrosnja[mesec] + telo.length > STANI_NA)
    throw new Error('Blizu si mesečnog limita, pa je snimanje zaustavljeno. Snimljeno ostaje, a ostatak nastavi sledećeg meseca istom komandom.')
  for (let pokusaj = 1; ; pokusaj++) {
    const r = await fetch(adresa, {
      method: 'POST',
      headers: {
        'Ocp-Apim-Subscription-Key': kljuc,
        'Content-Type': 'application/ssml+xml',
        'X-Microsoft-OutputFormat': 'audio-24khz-48kbitrate-mono-mp3',
        'User-Agent': 'anatomija',
      },
      body: telo,
    }).catch((e) => ({ ok: false, status: 0, statusText: e.message, headers: new Headers() }))
    if (r.ok) {
      const b = Buffer.from(await r.arrayBuffer())
      if (b.length) {
        potrosnja[mesec] += telo.length
        return b
      }
    }
    if (r.status === 401 || r.status === 403) throw new Error('Azure ne prihvata ključ. Proveri AZURE_SPEECH_KEY i AZURE_SPEECH_REGION u .env.local.')
    if (r.status === 400) throw new Error(`Azure ne prihvata zahtev za glas ${glas}. Proveri da li region „${region}“ ima taj glas.`)
    if (pokusaj >= 8) throw new Error(`Azure ne odgovara (${r.status} ${r.statusText ?? ''}). Pokreni komandu ponovo, nastaviće gde je stala.`)
    // 429 znači da je besplatni paket dostigao broj zahteva u minutu.
    await cekaj((Number(r.headers.get('retry-after')) || Math.min(60, 4 * pokusaj)) * 1000)
  }
}

const sviTekstovi = new Set([...tekstovi, ...odgovori])
const svi = new Map([...sviTekstovi].map((t) => [oznakaSnimka(t), t]))
const osnovni = new Map([...tekstovi].map((t) => [oznakaSnimka(t), t]))
const samoOdgovori = new Map([...svi].filter(([o]) => !osnovni.has(o)))
const potrebni = saOdgovorima ? svi : osnovni
if (svi.size !== sviTekstovi.size) throw new Error('Dva teksta imaju istu oznaku snimka.')

const naDisku = (ko) => readdirSync(join(izlaz, ko)).filter((f) => f.endsWith('.mp3')).map((f) => f.slice(0, -4))
const upisiSpisak = () =>
  writeFileSync(join(izlaz, 'spisak.json'), JSON.stringify(Object.fromEntries(Object.keys(GLASOVI).map((ko) => [ko, naDisku(ko)]))))

// Prvi put nema dnevnika, pa se potrošnja procenjuje iz snimaka napravljenih ovog meseca.
if (!existsSync(dnevnik))
  for (const [ko, glas] of Object.entries(GLASOVI))
    for (const [o, t] of svi) {
      const snimak = join(izlaz, ko, `${o}.mp3`)
      if (existsSync(snimak) && statSync(snimak).mtime.toISOString().startsWith(mesec)) potrosnja[mesec] += zahtev(t, glas).length
    }

if (samoStanje) {
  console.log(stanje())
  for (const [ime, spisak] of [['Opisi i pitanja', osnovni], ['Ponuđeni odgovori', samoOdgovori]]) {
    let fali = 0, znakovi = 0
    for (const [ko, glas] of Object.entries(GLASOVI))
      for (const [o, t] of spisak) if (!existsSync(join(izlaz, ko, `${o}.mp3`))) { fali++; znakovi += zahtev(t, glas).length }
    console.log(`${ime}: ${fali ? `ostalo ${fali} snimaka, najviše ${broj(znakovi)} znakova` : 'sve je snimljeno'}.`)
  }
  process.exit(0)
}

for (const ko of Object.keys(GLASOVI)) mkdirSync(join(izlaz, ko), { recursive: true })
const sacuvaj = () => { upisiSpisak(); writeFileSync(dnevnik, JSON.stringify(potrosnja)) }
// I kad se prekine sa Ctrl+C, spisak i potrošnja ostaju tačni.
process.on('SIGINT', () => { sacuvaj(); console.log(`\nPrekinuto. ${stanje()}`); process.exit(130) })
let novih = 0
try {
  for (const [ko, glas] of Object.entries(GLASOVI)) {
    const fali = [...potrebni].filter(([o]) => !existsSync(join(izlaz, ko, `${o}.mp3`)))
    console.log(`${ko}: ${fali.length} za snimanje, ${potrebni.size - fali.length} već postoji`)
    for (const [i, [oznaka, tekst]] of fali.entries()) {
      writeFileSync(join(izlaz, ko, `${oznaka}.mp3`), await snimi(tekst, glas))
      novih++
      if ((i + 1) % 25 === 0) { sacuvaj(); console.log(`  ${i + 1} od ${fali.length}`) }
    }
    if (!proba)
      for (const o of naDisku(ko)) if (!svi.has(o)) unlinkSync(join(izlaz, ko, `${o}.mp3`)) // tekst više ne postoji
  }
} catch (e) {
  console.error(e.message)
  process.exitCode = 1
} finally {
  sacuvaj()
  console.log(`Snimljeno: ${novih}. ${stanje()}`)
}
