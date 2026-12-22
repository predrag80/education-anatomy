import { useCallback, useEffect, useRef, useState } from 'react'
import { nadjiDeo, type Deo } from '../sadrzaj'
import { useStanje } from '../stanje'
import { opisDela, pokretniDelovi } from '../sadrzaj/rad'
import { usePismo } from '../pismo'
import { napraviPitanje, pitanjeZaRazmisljanje, type Pitanje } from '../pitanja'
import { citaj, useMozeGlas } from '../glas'
import { NIJE_TO, ODLICNO, POHVALA } from '../izgovor'
import { Lik, type Raspolozenje } from './Lik'

export const MESTA_ZA_NASTAVNIKA = '(min-width: 75rem) and (min-height: 43rem)'
const SLOVA_U_SEKUNDI = 55
const malo = () => matchMedia('(prefers-reduced-motion: reduce)').matches

/** Ispisuje tekst kao da ga neko izgovara. Klik na tekst ga odmah prikazuje do kraja. */
function useIspis(tekst: string) {
  const [stanje, postavi] = useState({ tekst, duzina: malo() ? tekst.length : 0 })
  const duzina = stanje.tekst === tekst ? stanje.duzina : malo() ? tekst.length : 0
  useEffect(() => {
    if (malo()) return
    const pocetak = performance.now()
    let id = 0
    const korak = (sad: number) => {
      const d = Math.min(tekst.length, Math.floor(((sad - pocetak) / 1000) * SLOVA_U_SEKUNDI))
      postavi((s) => (s.tekst === tekst && s.duzina >= tekst.length ? s : { tekst, duzina: d }))
      if (d < tekst.length) id = requestAnimationFrame(korak)
    }
    id = requestAnimationFrame(korak)
    return () => cancelAnimationFrame(id)
  }, [tekst])
  const doKraja = useCallback(() => postavi({ tekst, duzina: tekst.length }), [tekst])
  return { duzina, gotovo: duzina >= tekst.length, doKraja }
}

const dugme = 'min-h-11 border-2 border-tabla px-3 text-left font-semibold hover:bg-zuta/40'

function Razgovor({ deo, uPanelu }: { deo: Deo; uPanelu: boolean }) {
  const t = usePismo()
  const nivo = useStanje((s) => s.nivo)
  const rad = useStanje((s) => s.rad)
  const glasno = useStanje((s) => s.glasno)
  const { zatvori, postaviGlasno, postaviPita } = useStanje.getState()
  const lik = useStanje((s) => s.lik)
  const [drugiNivo, postaviDrugi] = useState(false)
  const [pitanje, postaviPitanje] = useState<Pitanje | null>(null)
  const [odgovor, postaviOdgovor] = useState<string | null>(null)
  const [cita, postaviCita] = useState(false)
  const [citaOdgovor, postaviCitaOdgovor] = useState<string | null>(null)

  const tacno = pitanje !== null && odgovor === pitanje.tacan
  const prikazaniNivo = drugiNivo ? (nivo === 'osnovna' ? 'srednja' : 'osnovna') : nivo
  // Tekst je podeljen na delove, jer svaki deo ima svoj snimak.
  const delovi = !pitanje ? [opisDela(deo, prikazaniNivo, rad)]
    : odgovor === null ? [pitanje.tekst]
    : tacno ? [POHVALA, pitanje.objasnjenje ?? ODLICNO]
    : [NIJE_TO, pitanje.tekst]
  const tekst = delovi.join(' ')
  // Latinske nazive srpski glas ne bi pročitao kako treba. Odgovor koji je već precrtan se ne ponavlja.
  const zaIzbor = pitanje && !tacno && !pitanje.latinski ? pitanje.odgovori.filter((o) => o !== odgovor) : []
  const mozeGlas = useMozeGlas(delovi, lik)
  const raspolozenje: Raspolozenje = !pitanje ? 'objasnjava' : odgovor === null ? 'pita' : tacno ? 'pohvala' : 'tesi'
  const { duzina, gotovo, doKraja } = useIspis(tekst)

  // Dok pitanje traje, panel sa strane ne prikazuje odgovor.
  useEffect(() => { postaviPita(pitanje !== null && !tacno) }, [pitanje, tacno, postaviPita])
  useEffect(() => () => postaviPita(false), [postaviPita])

  const zaCitanje = useRef({ delovi, zaIzbor })
  zaCitanje.current = { delovi, zaIzbor }
  useEffect(() => {
    if (!glasno || !mozeGlas) return
    postaviCita(true)
    const gotovoCitanje = () => { postaviCita(false); postaviCitaOdgovor(null) }
    const prekini = citaj(zaCitanje.current.delovi, zaCitanje.current.zaIzbor, lik, postaviCitaOdgovor, gotovoCitanje)
    return () => { prekini(); gotovoCitanje() }
  }, [tekst, glasno, mozeGlas, lik, odgovor])

  const prikaz = t(tekst)
  const nazadNaOpis = () => { postaviPitanje(null); postaviOdgovor(null) }

  const oblacic = (
    <div className="oblacic">
      <p className="sr-only" aria-live="polite">{prikaz}</p>
      {/* Ceo tekst zauzima mesto od početka, da oblačić ne menja veličinu dok nastavnik govori. */}
      {mozeGlas && (
        <button type="button" aria-pressed={glasno} onClick={() => postaviGlasno(!glasno)}
          className={`mb-3 flex min-h-11 w-full items-center gap-2.5 border-2 border-mastilo px-3 font-bold ${glasno ? 'bg-zuta' : 'bg-white hover:bg-zuta/40'}`}>
          <svg viewBox="0 0 24 24" className="h-6 w-6 flex-none" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z" fill="currentColor" />
            {glasno ? <path d="M15.5 9a4.2 4.2 0 0 1 0 6M18.3 6.5a8 8 0 0 1 0 11" /> : <path d="m16 9.5 5 5M21 9.5l-5 5" />}
          </svg>
          {t(glasno ? 'Glas je uključen' : 'Čitaj naglas')}
        </button>
      )}
      <p aria-hidden="true" onClick={doKraja} className="text-lg leading-snug">
        {prikaz.slice(0, duzina)}<span className="invisible">{prikaz.slice(duzina)}</span>
      </p>
      {pitanje && !tacno && (
        <div className="mt-3 grid gap-2">
          {pitanje.odgovori.map((o) => (
            <button key={o} type="button" onClick={() => postaviOdgovor(o)} lang={pitanje.latinski ? 'la' : undefined}
              className={`${dugme} font-normal ${o === odgovor ? 'border-pogresno line-through' : o === citaOdgovor ? 'bg-zuta/40' : ''}`}>
              {pitanje.latinski ? o : t(o)}
            </button>
          ))}
        </div>
      )}
      <div className="mt-3 flex flex-wrap gap-2">
        {tacno && pitanje.objasnjenje && (
          <button type="button" onClick={() => { postaviOdgovor(null); postaviPitanje(napraviPitanje(deo, nivo)) }}
            className="min-h-11 bg-tabla px-3 font-semibold text-kreda hover:bg-tabla-tamna">{t('Još jedno pitanje')}</button>
        )}
        {pitanje
          ? <button type="button" onClick={nazadNaOpis} className={tacno ? dugme : 'min-h-11 underline underline-offset-4'}>{t('Nazad na objašnjenje')}</button>
          : <>
              <button type="button" onClick={() => { postaviOdgovor(null); postaviPitanje(pitanjeZaRazmisljanje(deo, nivo)) }}
                className="min-h-11 bg-tabla px-3 font-semibold text-kreda hover:bg-tabla-tamna">{t('Postavi mi pitanje')}</button>
              <button type="button" onClick={() => postaviDrugi(!drugiNivo)} className={dugme}>
                {t(prikazaniNivo === 'osnovna' ? 'Reci mi više' : 'Objasni jednostavnije')}
              </button>
            </>}
      </div>
      {!uPanelu && (
        <div className="mt-1 text-right text-base">
          <button type="button" onClick={zatvori} className="min-h-11 text-sivo underline underline-offset-4 hover:text-mastilo">{t('Hvala, dosta')}</button>
        </div>
      )}
    </div>
  )

  return (
    <div className={uPanelu ? 'nastavnik-panel' : 'nastavnik-scena'} role="group" aria-label={t(lik === 'nastavnica' ? 'Nastavnica' : 'Nastavnik')}>
      {oblacic}
      <Lik ko={lik} raspolozenje={raspolozenje} govori={!gotovo || cita} />
    </div>
  )
}

/** Na velikom ekranu nastavnik stoji pored modela, a na manjem u panelu, da ne zakloni model. */
export function useSirokEkran() {
  const [sirok, postavi] = useState(() => matchMedia(MESTA_ZA_NASTAVNIKA).matches)
  useEffect(() => {
    const m = matchMedia(MESTA_ZA_NASTAVNIKA)
    const promena = () => postavi(m.matches)
    m.addEventListener('change', promena)
    return () => m.removeEventListener('change', promena)
  }, [])
  return sirok
}

const POZDRAV = {
  skelet: 'Klikni na bilo koju kost, a ja ću ti objasniti čemu služi.',
  misici: 'Klikni na bilo koji mišić, a ja ću ti objasniti šta pokreće.',
  organi: 'Klikni na bilo koji organ, a ja ću ti objasniti kako radi.',
}

/** Dok ništa nije izabrano, tutor stoji pored modela i poziva na klik. */
function Pozdrav() {
  const t = usePismo()
  const lik = useStanje((s) => s.lik)
  const sistem = useStanje((s) => s.sistem)
  const { gotovo } = useIspis(POZDRAV[sistem])
  return (
    <div key={lik} className="nastavnik-scena" role="group" aria-label={t(lik === 'nastavnica' ? 'Nastavnica' : 'Nastavnik')}>
      <div className="oblacic pb-4!">
        <p className="text-lg leading-snug"><strong>{t('Zdravo!')}</strong> {t(POZDRAV[sistem])}</p>
      </div>
      <Lik ko={lik} raspolozenje="objasnjava" govori={!gotovo} />
    </div>
  )
}

export function Nastavnik({ mesto }: { mesto: 'scena' | 'panel' }) {
  const tu = useStanje((s) => s.nastavnik && !s.kviz)
  const id = useStanje((s) => s.izbor?.id)
  const nivo = useStanje((s) => s.nivo)
  const trci = useStanje((s) => s.rad === 'trci')
  const sirok = useSirokEkran()
  if (!tu || sirok !== (mesto === 'scena')) return null
  if (!id) return mesto === 'scena' ? <Pozdrav /> : null
  // Nov deo, nivo ili tempo počinje nov razgovor.
  return <Razgovor key={`${id}/${nivo}/${trci && pokretniDelovi.has(id)}`} deo={nadjiDeo(id)} uPanelu={mesto === 'panel'} />
}

/** Naziv dela pored kursora. Tokom kviza se ne prikazuje, jer bi odao odgovor. */
export function NazivUzKursor() {
  const t = usePismo()
  const okvir = useRef<HTMLDivElement>(null)
  const ispod = useStanje((s) => (s.kviz || s.ispod === s.izbor?.id ? null : s.ispod))
  const [naModelu, postaviNaModelu] = useState(false)
  useEffect(() => {
    const pomeri = (e: PointerEvent) => {
      const na = e.pointerType === 'mouse' && e.buttons === 0 && e.target instanceof HTMLCanvasElement
      postaviNaModelu(na)
      if (na && okvir.current) okvir.current.style.transform = `translate(${e.clientX + 16}px, ${e.clientY + 18}px)`
    }
    addEventListener('pointermove', pomeri)
    return () => removeEventListener('pointermove', pomeri)
  }, [])
  return (
    <div ref={okvir} aria-hidden="true" className={`natpis pointer-events-none fixed top-0 left-0 z-30 bg-kreda px-2.5 pt-1 pb-1.5 text-lg text-mastilo ${ispod && naModelu ? '' : 'invisible'}`}>
      {ispod && t(nadjiDeo(ispod).naziv)}
    </div>
  )
}
