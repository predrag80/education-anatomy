import { useEffect, useRef, useState } from 'react'
import { useAppState } from '../state'
import { useScript } from '../script'
import { findPart, type Level } from '../content'
import { questions } from '../content/questions'
import { Character } from './Character'
import { Credits } from './Credits'
import { Toggle } from './Toggle'

const image = (s: string) => `${import.meta.env.BASE_URL}landing/${s}.webp`

/** What the lens can name: where each part is on the picture, in percent of its width and height. Measured on the 3D model. */
const SPOTS: [id: string, x: number, y: number][] = [
  ['cerebrum', 48.5, 3.9], ['mandibula', 49, 10.8], ['trachea', 48, 14.6],
  ['lungs', 43, 23], ['heart', 53.1, 25.5], ['diaphragm', 40, 31], ['liver', 51, 30.1], ['stomach', 55.4, 33],
  ['large-intestine', 38.5, 40.5], ['small-intestine', 51, 41], ['bladder', 47.5, 48.6],
  ['deltoid', 25.8, 19.4], ['biceps', 24.3, 28.1], ['forearm-flexors', 20.5, 39], ['hand-muscles', 17.5, 50.5],
  ['deltoid', 68.7, 20.1], ['biceps', 69.2, 27.7], ['forearm-flexors', 71.5, 39], ['hand-muscles', 79.5, 50.5],
  ['adductors', 43.9, 51], ['quadriceps', 37.2, 64.7], ['patella', 37.9, 72.3], ['tibialis-anterior', 35.8, 79.1], ['foot-muscles', 40.1, 95],
  ['adductors', 53.7, 51.7], ['quadriceps', 57.6, 65], ['patella', 57.8, 72], ['tibialis-anterior', 58.5, 79.2], ['foot-muscles', 55.2, 95.4],
  ['gastrocnemius', 51, 78.1],
]
/** The way around the body, as positions in SPOTS: from the heart down one leg, up the other side to the head, and back. */
const TOUR = [4, 7, 9, 25, 26, 27, 28, 29, 20, 14, 13, 12, 11, 0, 15, 16, 17, 18, 10, 6, 3]
const REST_SECONDS = 2.2

/** Distance on the picture, which is 2.1 times taller than wide. */
const distance = (x: number, y: number, [, sx, sy]: (typeof SPOTS)[number]) => Math.hypot(x - sx, (y - sy) * 2.1)
function spotUnder(x: number, y: number, current: number | null) {
  // The current spot wins ties, so the name does not flicker at the border between two.
  const score = (i: number) => distance(x, y, SPOTS[i]) - (i === current ? 2 : 0)
  const nearest = SPOTS.reduce((best, _, i) => (score(i) < score(best) ? i : best), 0)
  return distance(x, y, SPOTS[nearest]) < 13 ? nearest : null
}
/** The lens stops a little short of the top and bottom, so that it stays on the page. */
const lensAt = ([, x, y]: (typeof SPOTS)[number]) => ({ x, y: Math.min(Math.max(y, 9), 88) })

/** Parts whose elementary question makes sense on its own. A new one is shown every day. */
const TEASERS = ['cerebrum', 'patella', 'heart', 'stomach', 'orbicularis-oculi', 'facial-muscles', 'intervertebral-discs', 'brainstem']
const teaserOfTheDay = () => TEASERS[Math.floor(Date.now() / 86_400_000) % TEASERS.length]

/**
 * A skeleton with a magnifier: organs and muscles show through the lens, which tours the body by itself.
 * A mouse takes the lens by moving over the figure and lets go with a click; a finger holds it only while touching.
 */
function LensBody({ onSpot }: { /** Called with the part under the lens, but not while the lens is between two parts. */ onSpot: (id: string) => void }) {
  const frame = useRef<HTMLDivElement>(null)
  const lens = useRef({ ...lensAt(SPOTS[TOUR[0]]), held: false, released: false })
  const [held, setHeld] = useState(false)
  const [spot, setSpot] = useState<number | null>(TOUR[0])
  const t = useScript()

  useEffect(() => { if (spot !== null) onSpot(SPOTS[spot][0]) }, [spot, onSpot])

  const place = (x: number, y: number) => {
    Object.assign(lens.current, { x, y })
    frame.current!.style.setProperty('--x', `${x}%`)
    frame.current!.style.setProperty('--y', `${y}%`)
  }
  const hold = (on: boolean) => { lens.current.held = on; setHeld(on) }

  useEffect(() => {
    place(lens.current.x, lens.current.y)
    if (held || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    // On large screens the figure runs off the bottom of the page, so the tour skips what is not in view.
    const inView = (i: number) => {
      const r = frame.current!.getBoundingClientRect()
      return r.top + (r.height * SPOTS[i][2]) / 100 + r.height * 0.05 < innerHeight
    }
    // Goes on to the stop nearest to where the lens was let go.
    const { x: x0, y: y0 } = lens.current
    let stop = TOUR.reduce((best, i, n) => (inView(i) && distance(x0, y0, SPOTS[i]) < distance(x0, y0, SPOTS[TOUR[best]]) ? n : best), 0)
    let rest = 0
    let id = 0
    let last = performance.now()
    const step = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.1)
      last = now
      const target = lensAt(SPOTS[TOUR[stop]]), { x, y } = lens.current
      const dx = target.x - x, dy = target.y - y, left = Math.hypot(dx, dy * 2.1)
      if (left > 0.5) {
        // Glides at an even pace and slows down as it arrives. Names wait until then, so they do not flash by.
        const share = Math.min((Math.min(left * 1.6, 34) * dt + 0.01) / left, 1)
        place(x + dx * share, y + dy * share)
        setSpot(left < 5 ? TOUR[stop] : null)
      } else if ((rest += dt) > REST_SECONDS) {
        rest = 0
        do stop = (stop + 1) % TOUR.length
        while (stop !== 0 && !inView(TOUR[stop]))
      }
      id = requestAnimationFrame(step)
    }
    id = requestAnimationFrame(step)
    return () => cancelAnimationFrame(id)
  }, [held])

  const follow = (e: React.PointerEvent) => {
    const r = frame.current!.getBoundingClientRect()
    const x = ((e.clientX - r.left) / r.width) * 100, y = ((e.clientY - r.top) / r.height) * 100
    place(x, y)
    setSpot((now) => spotUnder(x, y, now))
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
      <div className="lens-body-inside">
        <img src={image('inside')} alt="" width={1000} height={2100} draggable={false} />
        {/* The same picture again, cut down to the heart, so that only the heart moves. */}
        <img src={image('inside')} alt="" width={1000} height={2100} draggable={false} className="lens-heart" data-beating={spot !== null && SPOTS[spot][0] === 'heart'} />
      </div>
      <div className="lens" />
      {spot !== null && (
        <div className="lens-name" style={{ left: `${SPOTS[spot][1]}%`, top: `${SPOTS[spot][2]}%` }}>
          {/* On the far arm the name points inwards, so it stays clear of the text beside the figure. */}
          <div className="part-label" data-left={SPOTS[spot][1] > 62}><i /><span>{t(findPart(SPOTS[spot][0]).name)}</span></div>
        </div>
      )}
    </div>
  )
}

/** The tutor explains whatever is under the lens, in the words of the atlas. */
function LandingTutor({ id }: { id: string }) {
  const t = useScript()
  const who = useAppState((s) => s.character)
  const [speaking, setSpeaking] = useState(false)
  useEffect(() => {
    setSpeaking(true)
    const timer = setTimeout(() => setSpeaking(false), 1800)
    return () => clearTimeout(timer)
  }, [id])
  const part = findPart(id)
  // Like the figure, this only shows what the atlas offers, so screen readers skip the constant changes.
  return (
    <div className="landing-tutor" aria-hidden="true">
      <div className="bubble"><p><strong>{t(part.name)}</strong> {t(part.elementary)}</p></div>
      <Character who={who} mood="explaining" speaking={speaking} className="landing-tutor-body" />
      <span className="landing-tutor-head"><Character who={who} headOnly mood="explaining" speaking={speaking} /></span>
    </div>
  )
}

export function Landing() {
  const t = useScript()
  const script = useAppState((s) => s.script)
  const { setScript, setLevel, enterAtlas, askAbout } = useAppState.getState()
  // The 3D part starts loading while the pupil looks at the landing page.
  useEffect(() => { void import('./Scene') }, [])
  const [teaser] = useState(teaserOfTheDay)
  const [underLens, setUnderLens] = useState(SPOTS[TOUR[0]][0])
  const begin = (level: Level) => { setLevel(level); enterAtlas() }
  const buttonClass = 'min-h-14 bg-board px-3 text-lg font-bold text-chalk hover:bg-board-dark lg:min-h-16 lg:text-xl'

  return (
    <main className="landing">
      <div className="landing-top">
        <p><strong>{t('Zaviri u ljudsko telo')}</strong> <span>{t('Pomeri lupu i vidi šta je ispod kostiju.')}</span></p>
        <Toggle name={t('Pismo')} value={script} onSelect={setScript} options={[['latin', 'Latinica'], ['cyrillic', 'Ћирилица']]} />
      </div>
      <div className="landing-stage">
        <h1 className="landing-name">{t('Telopis')}</h1>
        <LensBody onSpot={setUnderLens} />
      </div>
      <LandingTutor id={underLens} />
      <div className="landing-action">
        <h2 className="text-lg font-bold lg:text-2xl">{t('U koju školu ideš?')}</h2>
        <div className="mt-2 grid grid-cols-2 gap-3 lg:mt-3">
          <button type="button" onClick={() => begin('elementary')} className={buttonClass}>{t('Osnovna')}</button>
          <button type="button" onClick={() => begin('high')} className={buttonClass}>{t('Srednja')}</button>
        </div>
        <button type="button" onClick={() => { setLevel('elementary'); askAbout(teaser) }} className="landing-teaser">
          <span>{t('Pitanje dana')}</span>
          <strong>{t(questions[teaser].elementary[0])}</strong>
        </button>
      </div>
      <Credits className="landing-credits" />
    </main>
  )
}
