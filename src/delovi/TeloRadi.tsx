import { useEffect, useRef, useState } from 'react'
import { useStanje } from '../stanje'
import { temaDela } from '../sadrzaj/rad'
import { usePismo } from '../pismo'
import { naTon, ritam } from '../ritam'
import { Segment } from './Segment'

function useZvukSrca(ukljucen: boolean) {
  const zvuk = useRef<AudioContext | null>(null)
  useEffect(() => {
    if (!ukljucen) return
    const c = (zvuk.current ??= new AudioContext())
    void c.resume()
    return naTon((ton) => {
      const t = c.currentTime
      const o = c.createOscillator(), g = c.createGain()
      const [visina, duzina, jacina] = ton === 'lup' ? [58, 0.16, 0.9] : [82, 0.1, 0.55]
      o.frequency.setValueAtTime(visina * 1.6, t)
      o.frequency.exponentialRampToValueAtTime(visina, t + 0.05)
      g.gain.setValueAtTime(0.0001, t)
      g.gain.exponentialRampToValueAtTime(jacina, t + 0.012)
      g.gain.exponentialRampToValueAtTime(0.0001, t + duzina)
      o.connect(g).connect(c.destination)
      o.start(t)
      o.stop(t + duzina + 0.02)
    })
  }, [ukljucen])
  useEffect(() => () => { void zvuk.current?.close(); zvuk.current = null }, [])
}

const TEKST = {
  srce: { naslov: 'Rad srca', pokreni: 'Pokreni srce', mir: 'Mirovanje', trci: 'Trčanje' },
  disanje: { naslov: 'Disanje', pokreni: 'Pokreni disanje', mir: 'U miru', trci: 'Pri trčanju' },
  sve: { naslov: 'Srce i pluća', pokreni: 'Pokreni srce i pluća', mir: 'Mirovanje', trci: 'Trčanje' },
}

/** Komande za rad srca i pluća. Prikazuju samo ono što ima veze sa izabranim organom. */
export function TeloRadi() {
  const t = usePismo()
  const rad = useStanje((s) => s.rad)
  const id = useStanje((s) => s.izbor?.id)
  const tema = id ? temaDela[id] : 'sve'
  const { postaviRad } = useStanje.getState()
  const [zvuk, postaviZvuk] = useState(false)
  const [brojevi, postaviBrojeve] = useState({ puls: 70, udaha: 14 })
  useZvukSrca(zvuk && rad !== null && tema !== 'disanje')

  useEffect(() => {
    if (!rad) return
    const osvezi = () => postaviBrojeve({ puls: Math.round(ritam.puls), udaha: Math.round(ritam.udaha) })
    osvezi()
    const id = setInterval(osvezi, 400)
    return () => clearInterval(id)
  }, [rad])

  if (!tema) return null
  const tekst = TEKST[tema]
  // Na telefonu red ispod zaglavlja, a na računaru uokvirena kutija desno.
  const mesto = 'relative order-1 z-10 px-4 pt-1 md:absolute md:top-20 md:right-8 md:p-0'
  if (!rad)
    return (
      <div className={mesto}>
        <button type="button" onClick={() => postaviRad('mir')} className="min-h-11 border-2 border-kreda/70 bg-tabla px-4 hover:bg-tabla-tamna md:w-64">
          {t(tekst.pokreni)}
        </button>
      </div>
    )
  return (
    <section aria-label={t(tekst.naslov)} className={`${mesto} flex items-center justify-between gap-3 md:block md:w-64 md:border-2 md:border-kreda/70 md:bg-tabla md:p-3 md:pb-0.5`}>
      <dl className="pointer-events-none absolute top-full left-4 mt-1 text-sm leading-snug tabular-nums md:static md:mt-0 md:mb-2 md:text-base">
        {tema !== 'disanje' && <Broj vrednost={brojevi.puls} jedinica={t('otkucaja u minuti')} />}
        {tema !== 'srce' && <Broj vrednost={brojevi.udaha} jedinica={t('udaha u minuti')} />}
      </dl>
      <Segment siroko naziv={t(tekst.naslov)} vrednost={rad} promeni={postaviRad} opcije={[['mir', t(tekst.mir)], ['trci', t(tekst.trci)]]} />
      <div className="flex flex-none gap-3 md:mt-1 md:justify-between">
        <button type="button" onClick={() => postaviRad(null)} className="min-h-11 underline underline-offset-4">{t('Zaustavi')}</button>
        {tema !== 'disanje' && (
          <button type="button" aria-pressed={zvuk} onClick={() => postaviZvuk(!zvuk)} className="min-h-11 underline underline-offset-4">
            {t(zvuk ? 'Bez zvuka' : 'Zvuk')}
          </button>
        )}
      </div>
    </section>
  )
}

function Broj({ vrednost, jedinica }: { vrednost: number; jedinica: string }) {
  return (
    <div className="flex items-baseline gap-1.5 md:gap-2">
      <dd className="order-1 text-lg font-bold md:text-3xl md:leading-tight">{vrednost}</dd>
      <dt className="order-2">{jedinica}</dt>
    </div>
  )
}
