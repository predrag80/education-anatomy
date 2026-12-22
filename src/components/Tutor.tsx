import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { findPart, type BodyPart } from '../content'
import { useAppState } from '../state'
import { describePart, animatedParts } from '../content/activity'
import { useScript } from '../script'
import { makeQuestion, thinkingQuestion, type Question } from '../questions'
import { readAloud, useCanSpeak } from '../voice'
import { TRY_AGAIN, WELL_DONE, PRAISE } from '../phrases'
import { Character, type Mood } from './Character'

export const TUTOR_BESIDE_MODEL = '(min-width: 75rem) and (min-height: 43rem)'
const CHARS_PER_SECOND = 55
const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches

/** Types the text out as if someone were speaking it. Clicking the text shows it in full at once. */
function useTypewriter(text: string) {
  const [status, set] = useState({ text, length: reducedMotion() ? text.length : 0 })
  const length = status.text === text ? status.length : reducedMotion() ? text.length : 0
  useEffect(() => {
    if (reducedMotion()) return
    const startTime = performance.now()
    let id = 0
    const step = (now: number) => {
      const d = Math.min(text.length, Math.floor(((now - startTime) / 1000) * CHARS_PER_SECOND))
      set((s) => (s.text === text && s.length >= text.length ? s : { text, length: d }))
      if (d < text.length) id = requestAnimationFrame(step)
    }
    id = requestAnimationFrame(step)
    return () => cancelAnimationFrame(id)
  }, [text])
  const finish = useCallback(() => set({ text, length: text.length }), [text])
  return { length, done: length >= text.length, finish }
}

function scrollPanelUp() {
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
  document.querySelector('.panel-scroll')?.scrollTo({ top: 0, behavior: calm ? 'auto' : 'smooth' })
}

const buttonClass = 'min-h-11 border-2 border-board px-3 text-left font-semibold hover:bg-yellow/40'

/** What the character is doing while the bubble shows its text. */
interface Pose { mood: Mood; speaking: boolean }
type OnPose = (pose: Pose) => void

function usePose(onPose: OnPose, mood: Mood, speaking: boolean) {
  useLayoutEffect(() => { onPose({ mood, speaking }) }, [onPose, mood, speaking])
}

function Conversation({ part, inPanel, onPose }: { part: BodyPart; inPanel: boolean; onPose: OnPose }) {
  const t = useScript()
  const level = useAppState((s) => s.level)
  const activity = useAppState((s) => s.activity)
  const voiceOn = useAppState((s) => s.voiceOn)
  const { closePart, setVoiceOn, setAsking } = useAppState.getState()
  const character = useAppState((s) => s.character)
  const [otherLevel, setOtherLevel] = useState(false)
  const [question, setQuestion] = useState<Question | null>(() => (useAppState.getState().askFirst === part.id ? thinkingQuestion(part, level) : null))
  const [answer, setAnswer] = useState<string | null>(null)
  const [reading, setReading] = useState(false)
  const [spokenAnswer, setSpokenAnswer] = useState<string | null>(null)

  const isCorrect = question !== null && answer === question.correct
  const shownLevel = otherLevel ? (level === 'elementary' ? 'high' : 'elementary') : level
  // The text is split into parts, because each part has its own recording.
  const parts = !question ? [describePart(part, shownLevel, activity)]
    : answer === null ? [question.text]
    : isCorrect ? [PRAISE, question.explanation ?? WELL_DONE]
    : [TRY_AGAIN, question.text]
  const text = parts.join(' ')
  // A Serbian voice would not read Latin names properly. An answer that is already crossed out is not repeated.
  const choices = question && !isCorrect && !question.latin ? question.answers.filter((o) => o !== answer) : []
  const canSpeak = useCanSpeak(parts, character)
  const mood: Mood = !question ? 'explaining' : answer === null ? 'asking' : isCorrect ? 'praising' : 'consoling'
  const { length, done, finish } = useTypewriter(text)

  usePose(onPose, mood, !done || reading)

  // While a question is open, the side panel does not show the answer.
  useEffect(() => { setAsking(question !== null && !isCorrect) }, [question, isCorrect, setAsking])
  useEffect(() => () => setAsking(false), [setAsking])

  // Only the first conversation after the landing page starts with a question.
  useEffect(() => { useAppState.setState({ askFirst: null }) }, [])

  // The panel returns to the tutor when a button further down brings a new text.
  const lastText = useRef(text)
  useEffect(() => {
    if (!inPanel || text === lastText.current) return
    lastText.current = text
    scrollPanelUp()
  }, [text, inPanel])

  const toRead = useRef({ parts, choices })
  toRead.current = { parts, choices }
  useEffect(() => {
    if (!voiceOn || !canSpeak) return
    setReading(true)
    const readingDone = () => { setReading(false); setSpokenAnswer(null) }
    const stopReading = readAloud(toRead.current.parts, toRead.current.choices, character, setSpokenAnswer, readingDone)
    return () => { stopReading(); readingDone() }
  }, [text, voiceOn, canSpeak, character, answer])

  const shown = t(text)
  const backToDescription = () => { setQuestion(null); setAnswer(null) }

  const voiceButton = canSpeak && (
    <button type="button" aria-pressed={voiceOn} onClick={() => setVoiceOn(!voiceOn)}
      className={`flex min-h-11 w-full items-center gap-2.5 border-2 border-ink px-3 font-bold ${inPanel ? 'mt-3' : 'mb-3'} ${voiceOn ? 'bg-yellow' : 'bg-white hover:bg-yellow/40'}`}>
      <svg viewBox="0 0 24 24" className="h-6 w-6 flex-none" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z" fill="currentColor" />
        {voiceOn ? <path d="M15.5 9a4.2 4.2 0 0 1 0 6M18.3 6.5a8 8 0 0 1 0 11" /> : <path d="m16 9.5 5 5M21 9.5l-5 5" />}
      </svg>
      {t(voiceOn ? 'Glas je uključen' : 'Čitaj naglas')}
    </button>
  )

  return (
    <div className="bubble">
      <p className="sr-only" aria-live="polite">{shown}</p>
      {/* The full text takes up its space from the start, so the bubble does not resize while the tutor speaks. */}
      {!inPanel && voiceButton}
      <p aria-hidden="true" onClick={finish} className="text-lg leading-snug">
        {shown.slice(0, length)}<span className="invisible">{shown.slice(length)}</span>
      </p>
      {/* In the panel the text and the answers come first, because there is little room. */}
      {inPanel && (!question || isCorrect) && voiceButton}
      {question && !isCorrect && (
        <div className="mt-3 grid gap-2">
          {question.answers.map((o) => (
            <button key={o} type="button" onClick={() => setAnswer(o)} lang={question.latin ? 'la' : undefined}
              className={`${buttonClass} font-normal ${o === answer ? 'border-wrong line-through' : o === spokenAnswer ? 'bg-yellow/40' : ''}`}>
              {question.latin ? o : t(o)}
            </button>
          ))}
        </div>
      )}
      {inPanel && question && !isCorrect && voiceButton}
      <div className="mt-3 flex flex-wrap gap-2">
        {isCorrect && question.explanation && (
          <button type="button" onClick={() => { setAnswer(null); setQuestion(makeQuestion(part, level)) }}
            className="min-h-11 bg-board px-3 font-semibold text-chalk hover:bg-board-dark">{t('Još jedno pitanje')}</button>
        )}
        {question
          ? <button type="button" onClick={backToDescription} className={isCorrect ? buttonClass : 'min-h-11 underline underline-offset-4'}>{t('Nazad na objašnjenje')}</button>
          : <>
              <button type="button" onClick={() => { setAnswer(null); setQuestion(thinkingQuestion(part, level)) }}
                className="min-h-11 bg-board px-3 font-semibold text-chalk hover:bg-board-dark">{t('Postavi mi pitanje')}</button>
              <button type="button" onClick={() => setOtherLevel(!otherLevel)} className={buttonClass}>
                {t(shownLevel === 'elementary' ? 'Reci mi više' : 'Objasni jednostavnije')}
              </button>
            </>}
      </div>
      {!inPanel && (
        <div className="mt-1 text-right text-base">
          <button type="button" onClick={closePart} className="min-h-11 text-muted underline underline-offset-4 hover:text-ink">{t('Hvala, dosta')}</button>
        </div>
      )}
    </div>
  )
}

/** On a large screen the tutor stands beside the model, on a smaller one in the panel, so as not to cover the model. */
export function useWideScreen() {
  const [wide, set] = useState(() => matchMedia(TUTOR_BESIDE_MODEL).matches)
  useEffect(() => {
    const m = matchMedia(TUTOR_BESIDE_MODEL)
    const onChange = () => set(m.matches)
    m.addEventListener('change', onChange)
    return () => m.removeEventListener('change', onChange)
  }, [])
  return wide
}

const GREETING = {
  skeleton: 'Klikni na bilo koju kost, a ja ću ti objasniti čemu služi.',
  muscles: 'Klikni na bilo koji mišić, a ja ću ti objasniti šta pokreće.',
  organs: 'Klikni na bilo koji organ, a ja ću ti objasniti kako radi.',
}

/** While nothing is selected, the tutor stands beside the model and invites a click. */
function Greeting({ onPose }: { onPose: OnPose }) {
  const t = useScript()
  const system = useAppState((s) => s.system)
  const { done } = useTypewriter(GREETING[system])
  usePose(onPose, 'explaining', !done)
  return (
    <div className="bubble pb-4!">
      <p className="text-lg leading-snug"><strong>{t('Zdravo!')}</strong> {t(GREETING[system])}</p>
    </div>
  )
}

export function Tutor({ place }: { place: 'scene' | 'panel' }) {
  const t = useScript()
  const visible = useAppState((s) => s.tutorOn && !s.quiz)
  const id = useAppState((s) => s.selection?.id)
  const level = useAppState((s) => s.level)
  const character = useAppState((s) => s.character)
  const running = useAppState((s) => s.activity === 'running')
  const wide = useWideScreen()
  const [pose, setPose] = useState<Pose>({ mood: 'explaining', speaking: false })
  const inPanel = place === 'panel'
  // The choice of tutor is below the bubble in the panel, so the new tutor is brought into view.
  const lastCharacter = useRef(character)
  useEffect(() => {
    if (inPanel && character !== lastCharacter.current) scrollPanelUp()
    lastCharacter.current = character
  }, [character, inPanel])
  if (!visible || wide === inPanel || (inPanel && !id)) return null
  // The tutor stays in place from click to click and only the bubble changes. Choosing the other tutor brings in a new one.
  return (
    <div key={character} className={inPanel ? 'tutor-panel' : 'tutor-scene'} role="group" aria-label={t(character === 'female' ? 'Nastavnica' : 'Nastavnik')}>
      {id
        // A new part, level or pace starts a new conversation.
        ? <Conversation key={`${id}/${level}/${running && animatedParts.has(id)}`} part={findPart(id)} inPanel={inPanel} onPose={setPose} />
        : <Greeting onPose={setPose} />}
      <Character who={character} mood={pose.mood} speaking={pose.speaking} />
    </div>
  )
}

/** Part name next to the cursor. Hidden during the quiz, because it would give away the answer. */
export function CursorTooltip() {
  const t = useScript()
  const frame = useRef<HTMLDivElement>(null)
  const hovered = useAppState((s) => (s.quiz || s.hovered === s.selection?.id ? null : s.hovered))
  const [overModel, setOverModel] = useState(false)
  useEffect(() => {
    const move = (e: PointerEvent) => {
      const na = e.pointerType === 'mouse' && e.buttons === 0 && e.target instanceof HTMLCanvasElement
      setOverModel(na)
      if (na && frame.current) frame.current.style.transform = `translate(${e.clientX + 16}px, ${e.clientY + 18}px)`
    }
    addEventListener('pointermove', move)
    return () => removeEventListener('pointermove', move)
  }, [])
  return (
    <div ref={frame} aria-hidden="true" className={`display pointer-events-none fixed top-0 left-0 z-30 bg-chalk px-2.5 pt-1 pb-1.5 text-lg text-ink ${hovered && overModel ? '' : 'invisible'}`}>
      {hovered && t(findPart(hovered).name)}
    </div>
  )
}
