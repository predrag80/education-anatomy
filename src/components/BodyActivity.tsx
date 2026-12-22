import { useEffect, useRef, useState } from 'react'
import { useAppState } from '../state'
import { topicOf } from '../content/activity'
import { useScript } from '../script'
import { onHeartSound, rhythm } from '../rhythm'
import { SegmentedControl } from './SegmentedControl'

function useHeartSound(enabled: boolean) {
  const audio = useRef<AudioContext | null>(null)
  useEffect(() => {
    if (!enabled) return
    const c = (audio.current ??= new AudioContext())
    void c.resume()
    return onHeartSound((sound) => {
      const t = c.currentTime
      const o = c.createOscillator(), g = c.createGain()
      const [height, length, volume] = sound === 'lub' ? [58, 0.16, 0.9] : [82, 0.1, 0.55]
      o.frequency.setValueAtTime(height * 1.6, t)
      o.frequency.exponentialRampToValueAtTime(height, t + 0.05)
      g.gain.setValueAtTime(0.0001, t)
      g.gain.exponentialRampToValueAtTime(volume, t + 0.012)
      g.gain.exponentialRampToValueAtTime(0.0001, t + length)
      o.connect(g).connect(c.destination)
      o.start(t)
      o.stop(t + length + 0.02)
    })
  }, [enabled])
  useEffect(() => () => { void audio.current?.close(); audio.current = null }, [])
}

const TEXT = {
  heart: { title: 'Rad srca', activate: 'Pokreni srce', rest: 'Mirovanje', running: 'Trčanje' },
  breathing: { title: 'Disanje', activate: 'Pokreni disanje', rest: 'U miru', running: 'Pri trčanju' },
  all: { title: 'Srce i pluća', activate: 'Pokreni srce i pluća', rest: 'Mirovanje', running: 'Trčanje' },
}

/** Heart and lung controls. They show only what relates to the selected organ. */
export function BodyActivity() {
  const t = useScript()
  const activity = useAppState((s) => s.activity)
  const id = useAppState((s) => s.selection?.id)
  const topic = id ? topicOf[id] : 'all'
  const { setActivity } = useAppState.getState()
  const [audio, setSound] = useState(false)
  const [readings, setReadings] = useState({ heartRate: 70, breathRate: 14 })
  useHeartSound(audio && activity !== null && topic !== 'breathing')

  useEffect(() => {
    if (!activity) return
    const refresh = () => setReadings({ heartRate: Math.round(rhythm.heartRate), breathRate: Math.round(rhythm.breathRate) })
    refresh()
    const id = setInterval(refresh, 400)
    return () => clearInterval(id)
  }, [activity])

  if (!topic) return null
  const text = TEXT[topic]
  // On a phone, a row below the header; on a computer, a framed box on the right.
  const place = 'relative order-1 z-10 px-4 pt-1 md:absolute md:top-20 md:right-8 md:p-0'
  if (!activity)
    return (
      <div className={place}>
        <button type="button" onClick={() => setActivity('rest')} className="min-h-11 border-2 border-chalk/70 bg-board px-4 hover:bg-board-dark md:w-64">
          {t(text.activate)}
        </button>
      </div>
    )
  return (
    <section aria-label={t(text.title)} className={`${place} flex items-center justify-between gap-3 md:block md:w-64 md:border-2 md:border-chalk/70 md:bg-board md:p-3 md:pb-0.5`}>
      <dl className="pointer-events-none absolute top-full left-4 mt-1 text-sm leading-snug tabular-nums md:static md:mt-0 md:mb-2 md:text-base">
        {topic !== 'breathing' && <Reading value={readings.heartRate} unit={t('otkucaja u minuti')} />}
        {topic !== 'heart' && <Reading value={readings.breathRate} unit={t('udaha u minuti')} />}
      </dl>
      <SegmentedControl wide name={t(text.title)} value={activity} onSelect={setActivity} options={[['rest', t(text.rest)], ['running', t(text.running)]]} />
      <div className="flex flex-none gap-3 md:mt-1 md:justify-between">
        <button type="button" onClick={() => setActivity(null)} className="min-h-11 underline underline-offset-4">{t('Zaustavi')}</button>
        {topic !== 'breathing' && (
          <button type="button" aria-pressed={audio} onClick={() => setSound(!audio)} className="min-h-11 underline underline-offset-4">
            {t(audio ? 'Bez zvuka' : 'Zvuk')}
          </button>
        )}
      </div>
    </section>
  )
}

function Reading({ value, unit }: { value: number; unit: string }) {
  return (
    <div className="flex items-baseline gap-1.5 md:gap-2">
      <dd className="order-1 text-lg font-bold md:text-3xl md:leading-tight">{value}</dd>
      <dt className="order-2">{unit}</dt>
    </div>
  )
}
