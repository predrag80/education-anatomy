// Proverava da svaki deo 3D modela ima opis, i obrnuto. Pokretanje: npm run proveri
import { readFileSync } from 'node:fs'
import { skelet } from '../src/sadrzaj/skelet.ts'
import { misici } from '../src/sadrzaj/misici.ts'
import { organi } from '../src/sadrzaj/organi.ts'
import { pitanjaSkelet } from '../src/sadrzaj/pitanja/skelet.ts'
import { pitanjaMisici } from '../src/sadrzaj/pitanja/misici.ts'
import { pitanjaOrgani } from '../src/sadrzaj/pitanja/organi.ts'

const mapa = JSON.parse(readFileSync(new URL('./mapa-modela.json', import.meta.url), 'utf8'))
const svi = new Set([...skelet, ...misici, ...organi].map((d) => d.id))
const greske = []
for (const [sistem, opisi] of Object.entries({ skelet, misici, organi })) {
  const uModelu = new Set(Object.keys(mapa[sistem]))
  // Čita imena direktno iz .glb fajla, jer je on ono što aplikacija prikazuje.
  const glb = readFileSync(new URL(`../public/modeli/${sistem}.glb`, import.meta.url))
  const json = JSON.parse(glb.subarray(20, 20 + glb.readUInt32LE(12)).toString())
  const uGlb = new Set(json.nodes.map((n) => n.name.split('__')[0]))
  for (const id of uModelu) if (!uGlb.has(id)) greske.push(`${sistem}: „${id}“ je u mapi, ali nije u .glb fajlu`)
  const polUGlb = new Map(json.nodes.map((n) => n.name.split('__')).map(([id, , pol]) => [id, pol]))
  const uOpisima = new Set(opisi.map((d) => d.id))
  if (uOpisima.size !== opisi.length) greske.push(`${sistem}: neki id se ponavlja`)
  for (const id of uGlb) if (!uOpisima.has(id)) greske.push(`${sistem}: „${id}“ nema opis`)
  for (const d of opisi) {
    if (!uGlb.has(d.id)) greske.push(`${sistem}: „${d.id}“ ne postoji u modelu`)
    if (d.pol && polUGlb.get(d.id) !== d.pol) greske.push(`${d.id}: pol u opisu i u modelu se ne slaže`)
    for (const v of d.veze) if (!svi.has(v)) greske.push(`${d.id}: nepoznata veza „${v}“`)
  }
}
const parovi = [[skelet, pitanjaSkelet], [misici, pitanjaMisici], [organi, pitanjaOrgani]]
let brojPitanja = 0
for (const [opisi, pitanja] of parovi) {
  for (const id of Object.keys(pitanja)) if (!opisi.some((d) => d.id === id)) greske.push(`pitanje za nepoznat deo „${id}“`)
  for (const { id } of opisi)
    for (const nivo of ['osnovna', 'srednja']) {
      const p = pitanja[id]?.[nivo]
      if (!p) { greske.push(`${id}: nema pitanje za nivo ${nivo}`); continue }
      brojPitanja++
      if (p.length !== 5 || p.some((x) => !x.trim())) greske.push(`${id}/${nivo}: pitanje nije potpuno`)
      if (new Set(p.slice(1, 4)).size !== 3) greske.push(`${id}/${nivo}: odgovori se ponavljaju`)
    }
}
// Zalutala ćirilična slova u latiničnom tekstu izgledaju isto, ali kvare pretragu i preslovljavanje.
const sve = JSON.stringify([skelet, misici, organi, parovi.map((p) => p[1])])
if (/[\u0400-\u04ff]/.test(sve)) greske.push(`ćirilično slovo u tekstu: ${sve.match(/.{15}[\u0400-\u04ff].{5}/)?.[0]}`)
if (greske.length) { console.error(greske.join('\n')); process.exit(1) }
console.log(`U redu: ${skelet.length} delova skeleta, ${misici.length} mišića i ${organi.length} organa, ${brojPitanja} pitanja.`)
