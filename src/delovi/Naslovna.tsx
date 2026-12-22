import { useEffect, useRef, useState } from 'react'
import { useStanje } from '../stanje'
import { usePismo } from '../pismo'
import type { Nivo } from '../sadrzaj'
import { Lik } from './Lik'
import { Potpis } from './Potpis'
import { Segment } from './Segment'
import { Prekidac } from './Prekidac'

const slika = (s: string) => `${import.meta.env.BASE_URL}naslovna/${s}.webp`

/** Skelet sa lupom: gde je lupa, vidi se sloj ispod. Dok je niko ne dira, lagano se kreće sama. */
function Telo({ sloj }: { sloj: 'misici' | 'organi' }) {
  const okvir = useRef<HTMLDivElement>(null)
  const dirnuto = useRef(false)
  useEffect(() => {
    const el = okvir.current!
    const na = (x: number, y: number) => { el.style.setProperty('--x', `${x}%`); el.style.setProperty('--y', `${y}%`) }
    na(47, 27)
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
    let id = 0
    const pocetak = performance.now()
    const korak = (sad: number) => {
      if (dirnuto.current) return
      const t = (sad - pocetak) / 1000
      na(47 + 9 * Math.sin(t * 0.7), 27 + 9 * Math.sin(t * 0.43))
      id = requestAnimationFrame(korak)
    }
    id = requestAnimationFrame(korak)
    return () => cancelAnimationFrame(id)
  }, [])
  const pomeri = (e: React.PointerEvent) => {
    dirnuto.current = true
    const r = okvir.current!.getBoundingClientRect()
    okvir.current!.style.setProperty('--x', `${((e.clientX - r.left) / r.width) * 100}%`)
    okvir.current!.style.setProperty('--y', `${((e.clientY - r.top) / r.height) * 100}%`)
  }
  return (
    <div ref={okvir} className="telo" onPointerMove={pomeri} onPointerDown={pomeri} aria-hidden="true">
      <img className="telo-osnova" src={slika('skelet')} alt="" width={1000} height={2100} draggable={false} />
      <div className="telo-lupa">
        <img src={slika('misici')} alt="" width={1000} height={2100} draggable={false} hidden={sloj !== 'misici'} />
        <img src={slika('organi')} alt="" width={1000} height={2100} draggable={false} hidden={sloj !== 'organi'} />
      </div>
      <div className="lupa" />
    </div>
  )
}

export function Naslovna() {
  const t = usePismo()
  const pismo = useStanje((s) => s.pismo)
  const lik = useStanje((s) => s.lik)
  const { postaviPismo, postaviNivo, udji } = useStanje.getState()
  const [sloj, postaviSloj] = useState<'misici' | 'organi'>('misici')
  // Dok učenik gleda naslovnu, 3D deo se već učitava.
  useEffect(() => { void import('./Scena') }, [])
  const kreni = (nivo: Nivo) => { postaviNivo(nivo); udji() }
  const dugme = 'min-h-14 flex-1 px-5 text-xl font-bold md:flex-none md:px-7 md:text-2xl'

  return (
    <main className="naslovna">
      <Telo sloj={sloj} />
      <div className="naslovna-tekst">
        <h1 className="natpis naslovna-ime">{t('Telopis')}</h1>
        <p className="naslovna-podnaslov natpis">{t('Zaviri u ljudsko telo')}</p>
        <p className="naslovna-opis">{t('Biologija za osnovnu i srednju školu. Klikni na kost, mišić ili organ u 3D-u, a nastavnica ili nastavnik ti objasni.')}</p>
      </div>
      <div className="naslovna-start">
        <h2 className="text-lg">{t('Izaberi školu i kreni')}</h2>
        <div className="mt-2 flex gap-3">
          <button type="button" onClick={() => kreni('osnovna')} className={`${dugme} bg-zuta text-mastilo hover:bg-white`}>{t('Osnovna')}</button>
          <button type="button" onClick={() => kreni('srednja')} className={`${dugme} border-2 border-kreda bg-tabla text-kreda hover:bg-kreda hover:text-mastilo`}>{t('Srednja')}</button>
        </div>
      </div>
      <div className="naslovna-lik"><Lik ko={lik} raspolozenje="objasnjava" govori={false} /></div>
      <div className="naslovna-sloj">
        <p>{t('Kroz lupu vidiš')}</p>
        <Segment naziv={t('Šta se vidi kroz lupu')} vrednost={sloj} promeni={postaviSloj}
          opcije={[['misici', t('Mišići')], ['organi', t('Organi')]]} />
      </div>
      <div className="naslovna-pismo">
        <Prekidac tamno naziv={t('Pismo')} vrednost={pismo} promeni={postaviPismo}
          opcije={[['latinica', 'Latinica'], ['cirilica', 'Ћирилица']]} />
      </div>
      <Potpis className="naslovna-potpis" />
    </main>
  )
}
