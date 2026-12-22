import { useEffect, useState } from 'react'
import { uCirilicu } from './pismo'
import { oznakaSnimka } from './izgovor'
import type { Ko } from './stanje'

type Spisak = Partial<Record<Ko, string[]>>
const folder = `${import.meta.env.BASE_URL}glas/`
let snimci: Record<Ko, Set<string>> = { nastavnik: new Set(), nastavnica: new Set() }
const ucitano = fetch(`${folder}spisak.json`)
  .then((r) => r.json() as Promise<Spisak>)
  .then((s) => { snimci = { nastavnik: new Set(s.nastavnik), nastavnica: new Set(s.nastavnica) } })
  .catch(() => { /* Snimci još nisu napravljeni. */ })

const podrzano = typeof window !== 'undefined' && 'speechSynthesis' in window

/** Samo pravi srpski glas. Hrvatski ili bosanski se namerno ne koriste. */
function srpskiGlas(ko: Ko) {
  if (!podrzano) return null
  const srpski = speechSynthesis.getVoices().filter((g) => /^sr\b/i.test(g.lang))
  // Edge ima oba glasa, pa svaki lik dobija svoj.
  const ime = ko === 'nastavnica' ? /sophie|sofija|female/i : /nicholas|nikola|\bmale/i
  return srpski.find((g) => ime.test(g.name)) ?? srpski[0] ?? null
}

const imaSnimke = (delovi: string[], ko: Ko) => delovi.every((d) => snimci[ko].has(oznakaSnimka(d)))

/** Da li ovaj tekst može da se pročita na srpskom: snimkom, ili srpskim glasom uređaja. */
export function useMozeGlas(delovi: string[], ko: Ko) {
  const [, osvezi] = useState(0)
  useEffect(() => {
    let ziv = true
    const promena = () => { if (ziv) osvezi((n) => n + 1) }
    void ucitano.then(promena)
    if (podrzano) speechSynthesis.addEventListener('voiceschanged', promena)
    return () => { ziv = false; if (podrzano) speechSynthesis.removeEventListener('voiceschanged', promena) }
  }, [])
  return imaSnimke(delovi, ko) || srpskiGlas(ko) !== null
}

let zvuk: HTMLAudioElement | null = null

/**
 * Čita delove, pa ponuđene odgovore ako mogu da se pročitaju istim glasom. Vraća funkciju koja prekida čitanje.
 * `naOdgovoru` javlja koji se odgovor upravo čita.
 */
export function citaj(delovi: string[], odgovori: string[], ko: Ko, naOdgovoru: (o: string | null) => void, kraj: () => void) {
  let prekinuto = false
  const javi = (i: number) => { if (!prekinuto) naOdgovoru(odgovori[i - delovi.length] ?? null) }
  const adrese: string[] = []
  if (imaSnimke(delovi, ko)) {
    // Isti element za sve snimke: iPhone dozvoljava zvuk samo elementu koji je već pušten na dodir.
    const a = (zvuk ??= new Audio())
    const redom = imaSnimke(odgovori, ko) ? [...delovi, ...odgovori] : delovi
    void (async () => {
      try {
        const snimljeno = await Promise.all(redom.map(async (d) => {
          const r = await fetch(`${folder}${ko}/${oznakaSnimka(d)}.mp3`)
          if (!r.ok) throw new Error(`Snimak nije dostupan (${r.status})`)
          return URL.createObjectURL(await r.blob())
        }))
        adrese.push(...snimljeno)
        for (const [i, adresa] of snimljeno.entries()) {
          if (prekinuto) return
          javi(i)
          await new Promise<void>((gotovo, greska) => {
            a.onended = a.onpause = () => gotovo()
            a.onerror = () => greska(new Error('Snimak ne može da se pusti'))
            a.src = adresa
            a.play().catch(greska)
          })
        }
      } catch (e) {
        if (!prekinuto) console.warn(e)
      } finally {
        if (prekinuto) adrese.forEach((x) => URL.revokeObjectURL(x))
        else kraj()
      }
    })()
  } else {
    const glas = srpskiGlas(ko)
    if (!glas) { kraj(); return () => {} }
    speechSynthesis.cancel()
    const redom = [...delovi, ...odgovori]
    redom.forEach((d, i) => {
      const r = new SpeechSynthesisUtterance(uCirilicu(d))
      r.voice = glas
      r.lang = glas.lang
      r.rate = 0.95
      r.onstart = () => javi(i)
      const zavrseno = () => { if (!prekinuto) kraj() }
      r.onerror = zavrseno
      if (i === redom.length - 1) r.onend = zavrseno
      speechSynthesis.speak(r)
    })
  }
  return () => {
    prekinuto = true
    zvuk?.pause()
    if (podrzano) speechSynthesis.cancel()
    adrese.forEach((x) => URL.revokeObjectURL(x))
  }
}
