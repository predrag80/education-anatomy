import { useEffect, useRef, useState } from 'react'
import { useAppState } from '../state'
import { useScript } from '../script'
import type { Level } from '../content'
import { Character } from './Character'
import { Credits } from './Credits'
import { Toggle } from './Toggle'

const image = (s: string) => `${import.meta.env.BASE_URL}landing/${s}.webp`

/**
 * A skeleton with a magnifier: the organs show through the lens, which drifts slowly by itself.
 * A mouse takes the lens by moving over the figure and lets go with a click; a finger holds it only while touching.
 */
function LensBody() {
  const frame = useRef<HTMLDivElement>(null)
  const lens = useRef({ x: 48, y: 30, held: false, released: false })
  const [held, setHeld] = useState(false)

  const place = (x: number, y: number) => {
    Object.assign(lens.current, { x, y })
    frame.current!.style.setProperty('--x', `${x}%`)
    frame.current!.style.setProperty('--y', `${y}%`)
  }
  const hold = (on: boolean) => { lens.current.held = on; setHeld(on) }

  useEffect(() => {
    place(lens.current.x, lens.current.y)
    if (held || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    let id = 0
    let last = performance.now()
    const step = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.1), t = now / 1000
      last = now
      // Eases towards the drifting path, so the lens glides on from wherever it was let go.
      const k = 1 - Math.exp(-dt * 0.5), { x, y } = lens.current
      place(x + (48 + 5 * Math.sin(t * 0.4) - x) * k, y + (30 + 7 * Math.sin(t * 0.27) - y) * k)
      id = requestAnimationFrame(step)
    }
    id = requestAnimationFrame(step)
    return () => cancelAnimationFrame(id)
  }, [held])

  const follow = (e: React.PointerEvent) => {
    const r = frame.current!.getBoundingClientRect()
    place(((e.clientX - r.left) / r.width) * 100, ((e.clientY - r.top) / r.height) * 100)
  }
  const isMouse = (e: React.PointerEvent) => e.pointerType === 'mouse'
  const onMove = (e: React.PointerEvent) => {
    // After a click the mouse has to leave the figure, or click again, to take the lens back.
    if (isMouse(e) && !lens.current.held && !lens.current.released) hold(true)
    if (lens.current.held) follow(e)
  }
  const onDown = (e: React.PointerEvent) => {
    const letGo = isMouse(e) && lens.current.held
    lens.current.released = letGo
    hold(!letGo)
    if (!letGo) follow(e)
  }
  const onLift = (e: React.PointerEvent) => { if (!isMouse(e)) hold(false) }

  return (
    <div ref={frame} className="lens-body" data-held={held} aria-hidden="true" onPointerMove={onMove} onPointerDown={onDown}
      onPointerUp={onLift} onPointerCancel={onLift} onPointerLeave={(e) => { onLift(e); lens.current.released = false }}>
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
