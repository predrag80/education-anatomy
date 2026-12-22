import { useEffect, useRef } from 'react'
import { useAppState } from '../state'
import { useScript } from '../script'
import type { Level } from '../content'
import { Character } from './Character'
import { Credits } from './Credits'
import { Toggle } from './Toggle'

const image = (s: string) => `${import.meta.env.BASE_URL}landing/${s}.webp`

/** A skeleton with a magnifier: the organs show through the lens. Until touched, the lens drifts slowly by itself. */
function LensBody() {
  const frame = useRef<HTMLDivElement>(null)
  const touched = useRef(false)
  useEffect(() => {
    const el = frame.current!
    const place = (x: number, y: number) => { el.style.setProperty('--x', `${x}%`); el.style.setProperty('--y', `${y}%`) }
    place(48, 30)
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
    let id = 0
    const startTime = performance.now()
    const step = (now: number) => {
      if (touched.current) return
      const t = (now - startTime) / 1000
      place(48 + 5 * Math.sin(t * 0.4), 30 + 7 * Math.sin(t * 0.27))
      id = requestAnimationFrame(step)
    }
    id = requestAnimationFrame(step)
    return () => cancelAnimationFrame(id)
  }, [])
  const move = (e: React.PointerEvent) => {
    touched.current = true
    const r = frame.current!.getBoundingClientRect()
    frame.current!.style.setProperty('--x', `${((e.clientX - r.left) / r.width) * 100}%`)
    frame.current!.style.setProperty('--y', `${((e.clientY - r.top) / r.height) * 100}%`)
  }
  return (
    <div ref={frame} className="lens-body" onPointerMove={move} onPointerDown={move} aria-hidden="true">
      <img className="lens-body-base" src={image('skeleton')} alt="" width={1000} height={2100} draggable={false} />
      <img className="lens-body-inside" src={image('organs')} alt="" width={1000} height={2100} draggable={false} />
      <div className="lens" />
    </div>
  )
}

export function Landing() {
  const t = useScript()
  const script = useAppState((s) => s.script)
  const { setScript, setLevel, enterAtlas } = useAppState.getState()
  // The 3D part starts loading while the pupil looks at the landing page.
  useEffect(() => { void import('./Scene') }, [])
  const begin = (level: Level) => { setLevel(level); enterAtlas() }
  const buttonClass = 'min-h-14 flex-1 px-4 text-lg font-bold md:min-h-16 md:flex-none md:px-8 md:text-xl'

  return (
    <main className="landing">
      <div className="landing-script">
        <Toggle name={t('Pismo')} value={script} onSelect={setScript} options={[['latin', 'Latinica'], ['cyrillic', 'Ћирилица']]} />
      </div>
      <div className="landing-text">
        <h1 className="display landing-name">{t('Telopis')}</h1>
        <p className="landing-tagline display">{t('Zaviri u ljudsko telo')}</p>
        <div className="landing-intro">
          <span className="landing-tutors" aria-hidden="true">
            {(['female', 'male'] as const).map((who) => (
              <span key={who}><Character who={who} headOnly mood="explaining" speaking={false} /></span>
            ))}
          </span>
          <p>{t('Klikni na kost, mišić ili organ, a nastavnica ili nastavnik će ti ga objasniti.')}</p>
        </div>
      </div>
      <div className="landing-figure"><LensBody /></div>
      <div className="landing-start">
        <h2 className="text-lg font-semibold">{t('U koju školu ideš?')}</h2>
        <div className="mt-2.5 flex gap-3">
          <button type="button" onClick={() => begin('elementary')} className={`${buttonClass} bg-board text-chalk hover:bg-board-dark`}>{t('Osnovna')}</button>
          <button type="button" onClick={() => begin('high')} className={`${buttonClass} bg-board text-chalk hover:bg-board-dark`}>{t('Srednja')}</button>
        </div>
      </div>
      <Credits className="landing-credits" />
    </main>
  )
}
