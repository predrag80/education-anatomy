import { useEffect, useMemo, useRef, useState } from 'react'
import { nadjiDeo, sadrzaj, sistemDela, type Deo } from '../sadrzaj'
import { trenutnaDubina } from '../istorija'
import { opisDela, pokretniDelovi } from '../sadrzaj/rad'
import { useStanje } from '../stanje'
import { usePismo, uCirilicu } from '../pismo'
import { Nastavnik } from './Nastavnik'
import { Kviz } from './Kviz'
import { IzborTutora, PozivTutora } from './Tutor'
import { Potpis } from './Potpis'

const bezKvacica = (s: string) => s.toLowerCase().replaceAll('đ', 'dj').normalize('NFD').replace(/[\u0300-\u036f]/g, '')

function odgovara(d: Deo, upit: string) {
  const u = upit.trim()
  return [d.naziv, d.latinski].some((n) => bezKvacica(n).includes(bezKvacica(u)))
    || uCirilicu(d.naziv).toLowerCase().includes(u.toLowerCase())
}

const TEKST = {
  skelet: { naslov: 'Klikni na kost', primer: 'npr. butna kost ili femur' },
  misici: { naslov: 'Klikni na mišić', primer: 'npr. biceps ili triceps' },
  organi: { naslov: 'Klikni na organ', primer: 'npr. srce ili cor' },
}

function Spisak() {
  const t = usePismo()
  const sistem = useStanje((s) => s.sistem)
  const { otvori, postaviIspod, pocniKviz } = useStanje.getState()
  const [upit, postaviUpit] = useState('')
  const grupe = useMemo(() => {
    const m = new Map<string, Deo[]>()
    for (const d of sadrzaj[sistem]) if (odgovara(d, upit)) m.set(d.grupa, [...(m.get(d.grupa) ?? []), d])
    return [...m]
  }, [sistem, upit])

  return (
    <>
      <h2 className="natpis pt-3 text-4xl md:pt-0">{t(TEKST[sistem].naslov)}</h2>
      <p className="mt-2 text-sivo">{t('Prevuci da okreneš model, a točkićem ili sa dva prsta ga približi.')}</p>
      <div className="mt-5"><IzborTutora /></div>
      <label className="mt-5 block">
        <span className="font-semibold">{t('Pretraži')}</span>
        <input type="search" value={upit} onChange={(e) => postaviUpit(e.target.value)}
          placeholder={t(TEKST[sistem].primer)}
          className="mt-1 h-12 w-full border-2 border-mastilo/50 bg-white px-3 placeholder:text-sivo" />
      </label>
      {/* Kviz je namerno tih: prvo se uči, pa se proverava znanje. */}
      <button type="button" onClick={pocniKviz} className="mt-1 min-h-11 text-sivo underline underline-offset-4 hover:text-mastilo">
        {t('Proveri znanje u kvizu')}
      </button>
      {grupe.length === 0 && (
        <p className="mt-6">{t('Nema dela sa tim nazivom. Proveri kako je napisan ili pogledaj drugi sistem.')}</p>
      )}
      {grupe.map(([grupa, delovi]) => (
        <section key={grupa} className="mt-4 mb-7">
          <h3 className="natpis text-2xl">{t(grupa)}</h3>
          <ul className="mt-1">
            {delovi.map((d) => (
              <li key={d.id} className="border-t border-mastilo/15">
                <button type="button" onClick={() => otvori(d.id)}
                  onPointerEnter={() => postaviIspod(d.id)} onPointerLeave={() => postaviIspod(null)}
                  className="flex min-h-11 w-full items-center px-1 text-left hover:bg-zuta/40">
                  {t(d.naziv)}
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </>
  )
}

function Nazad({ className }: { className: string }) {
  const t = usePismo()
  const prethodni = useStanje((s) => s.koraci[trenutnaDubina() - 1]?.izbor?.id)
  return (
    <button type="button" onClick={useStanje.getState().nazad} title={prethodni && t(nadjiDeo(prethodni).naziv)}
      className={`min-h-11 text-sivo underline underline-offset-4 hover:text-mastilo ${className}`}>
      {t('Nazad')}{prethodni && <span className="max-md:sr-only"> {t(NA[sistemDela(prethodni)])}</span>}
    </button>
  )
}

const NA = { skelet: 'na kost', misici: 'na mišić', organi: 'na organ' }

function Opis({ deo }: { deo: Deo }) {
  const t = usePismo()
  const nivo = useStanje((s) => s.nivo)
  const nastavnik = useStanje((s) => s.nastavnik)
  const rad = useStanje((s) => s.rad)
  const pita = useStanje((s) => s.pita)
  const { otvori, skloni } = useStanje.getState()
  return (
    <article>
      <Nazad className="mb-3 max-md:hidden" />
      <div className="pt-2 md:pt-0"><IzborTutora tihNaslov /></div>
      <div className="mt-3 flex items-start justify-between gap-3 md:mt-6">
        <h2 className="natpis text-4xl md:text-5xl">{t(deo.naziv)}</h2>
        <Nazad className="-mt-1 flex-none md:hidden" />
      </div>
      <p lang="la" className={`mt-1 text-lg italic md:mt-2 text-sivo ${pita ? 'invisible' : ''}`}>{deo.latinski}</p>
      {nastavnik ? <Nastavnik mesto="panel" /> : <p className="mt-3 text-xl leading-relaxed md:mt-6">{t(opisDela(deo, nivo, rad))}</p>}
      {!nastavnik && <PozivTutora />}
      <p className={`mt-6 border-l-4 border-zuta pl-3 ${pita ? 'invisible' : ''}`}>{t('U telu odraslog čoveka:')} <strong>{t(deo.broj)}</strong></p>
      {rad && pokretniDelovi.has(deo.id) && (
        <p className="mt-4 text-sivo">{t('Prikaz rada je pojednostavljen, a brojevi su okvirni i važe za odraslu osobu.')}</p>
      )}
      <button type="button" onClick={() => skloni(deo.id)} className="mt-6 min-h-12 w-full border-2 border-tabla px-5 text-lg font-semibold hover:bg-white">
        {t('Skloni i pogledaj ispod')}
      </button>
      <h3 className="natpis mt-8 text-2xl">{t('Povezano sa')}</h3>
      <ul className="mt-1">
        {deo.veze.map((id) => (
          <li key={id} className="border-t border-mastilo/15">
            <button type="button" onClick={() => otvori(id)} className="flex min-h-11 w-full items-center px-1 text-left hover:bg-zuta/40">
              {t(nadjiDeo(id).naziv)}
            </button>
          </li>
        ))}
      </ul>
    </article>
  )
}

export function Panel() {
  const izbor = useStanje((s) => s.izbor)
  const kviz = useStanje((s) => s.kviz)
  const okvir = useRef<HTMLDivElement>(null)
  useEffect(() => { okvir.current?.scrollTo(0, 0) }, [izbor?.id, kviz?.redni])
  return (
    <div ref={okvir} className="min-h-0 flex-1 overflow-y-auto px-4 pt-1 pb-10 md:pt-5 md:px-8">
      {kviz ? <Kviz kviz={kviz} /> : izbor ? <Opis deo={nadjiDeo(izbor.id)} /> : <Spisak />}
      <Potpis className="mt-10 block text-sivo md:hidden" />
    </div>
  )
}
