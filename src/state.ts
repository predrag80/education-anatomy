import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { findPart, systemOf, quizPool, type Level, type Sex, type System } from './content'
import { animatedParts } from './content/activity'
import type { Activity } from './rhythm'
import { stepDeeper, stepBack, resetHistory, trackHistory, currentDepth } from './history'

export type TutorId = 'male' | 'female'

export interface Selection {
  id: string
  side?: string
  /** The point on the model that the user clicked. */
  point?: [number, number, number]
}

export interface Quiz {
  questions: string[]
  index: number
  correctCount: number
  /** The part the pupil last clicked by mistake. */
  wrongId: string | null
  hadMistake: boolean
  solved: boolean
}

/** What was on screen at a given step, so that "back" can restore it. */
export type Step = Pick<State, 'system' | 'sex' | 'selection' | 'removed'>

const QUESTIONS_PER_QUIZ = 10

function shuffle<T>(items: T[]) {
  const a = [...items]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

/** What the browser remembers. The record may be old or damaged, so only valid values are used. */
const ALLOWED = {
  level: ['elementary', 'high'], script: ['latin', 'cyrillic'], character: ['male', 'female'],
  tutorOn: [true, false], voiceOn: [true, false],
} satisfies { [K in keyof State]?: readonly State[K][] }
function onlyValid(saved: unknown): Partial<State> {
  if (typeof saved !== 'object' || saved === null) return {}
  return Object.fromEntries(Object.entries(ALLOWED).flatMap(([k, allowed]) => {
    const v = Object.hasOwn(saved, k) ? (saved as Record<string, unknown>)[k] : undefined
    return (allowed as readonly unknown[]).includes(v) ? [[k, v]] : []
  }))
}

interface State {
  onLanding: boolean
  enterAtlas: () => void
  /** Opens the atlas at a part, with the tutor asking its question right away. */
  askAbout: (id: string) => void
  /** The part whose conversation should start with a question. */
  askFirst: string | null
  goToLanding: () => void
  system: System
  level: Level
  script: 'latin' | 'cyrillic'
  sex: Sex
  /** Parts the user removed to see what is underneath. */
  removed: string[]
  /** Whether the tutor appears on click and whether it reads aloud. */
  tutorOn: boolean
  character: TutorId
  voiceOn: boolean
  /** The tutor has asked a question, so the panel hides the answer. */
  asking: boolean
  /** Whether the heart and lungs are active, and at what pace. */
  activity: Activity | null
  /** The user stopped the body, so clicks no longer start it. */
  paused: boolean
  /** Previous steps, from the list to the part before the current one. */
  steps: Step[]
  selection: Selection | null
  hovered: string | null
  quiz: Quiz | null
  /** Camera request: go to a part, or show the whole model when id is null. */
  camera: { id: string | null; seq: number }

  setSystem: (s: System) => void
  setLevel: (n: Level) => void
  setScript: (p: State['script']) => void
  setSex: (p: Sex) => void
  setActivity: (r: Activity | null) => void
  setTutorOn: (da: boolean) => void
  setCharacter: (who: TutorId) => void
  setVoiceOn: (da: boolean) => void
  setAsking: (da: boolean) => void
  setHovered: (id: string | null) => void
  removePart: (id: string) => void
  restoreAll: () => void
  selectPart: (i: Selection) => void
  openPart: (id: string) => void
  closePart: () => void
  goBack: () => void
  showWholeModel: () => void
  startQuiz: () => void
  quitQuiz: () => void
  revealAnswer: () => void
  nextQuestion: () => void
}

export const useAppState = create<State>()(
  persist(
    (set, get) => {
      /** Clicking the heart, lungs, diaphragm or aorta starts the body; clicking any other part calms it. */
      const activate = (id: string) => {
        const { activity, paused } = get()
        const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches
        if (!animatedParts.has(id)) return { activity: null }
        return activity === null && !paused && !reducedMotion ? { activity: 'rest' as const } : {}
      }
      /** Remembers the current view and goes one step deeper. */
      const remember = () => {
        const { system, sex, selection, removed, steps } = get()
        const d = currentDepth()
        stepDeeper()
        return { steps: [...steps.slice(0, d), { system, sex, selection, removed }] }
      }
      const camera = (id: string | null) => ({ id, seq: get().camera.seq + 1 })
      return {
        // The address with #atlas opens the model directly, so a teacher can share that link too.
        onLanding: location.hash !== '#atlas',
        enterAtlas: () => { location.hash = 'atlas' },
        askAbout: (id) => {
          location.hash = 'atlas'
          set({ onLanding: false, tutorOn: true, askFirst: id })
          get().openPart(id)
        },
        askFirst: null,
        goToLanding: () => { location.hash = '' },
        system: 'skeleton',
        level: 'elementary',
        script: 'latin',
        sex: 'm',
        removed: [],
        tutorOn: true,
        character: 'male',
        voiceOn: false,
        asking: false,
        activity: null,
        paused: false,
        steps: [],
        selection: null,
        hovered: null,
        quiz: null,
        camera: { id: null, seq: 0 },

        setSystem: (system) => {
          if (system === get().system) return
          resetHistory()
          set({ steps: [], system, activity: null, selection: null, quiz: null, hovered: null, removed: [], camera: camera(null) })
        },
        setLevel: (level) => {
          set({ level })
          if (get().quiz) get().startQuiz()
        },
        setScript: (script) => set({ script }),
        setActivity: (activity) => set({ activity, paused: activity === null }),
        setTutorOn: (tutorOn) => set({ tutorOn }),
        setCharacter: (character) => set({ character }),
        setVoiceOn: (voiceOn) => set({ voiceOn }),
        setAsking: (asking) => set({ asking }),
        setSex: (sex) => {
          if (sex === get().sex) return
          const { selection, quiz } = get()
          const disappears = selection && findPart(selection.id).sex
          if (disappears) { resetHistory(); set({ steps: [] }) }
          // The clicked point belongs to the previous model, so the label is computed again.
          set({ sex, hovered: null, selection: !selection || disappears ? null : { id: selection.id } })
          if (quiz) get().startQuiz()
        },
        removePart: (id) => {
          const { quiz, removed } = get()
          if (quiz && !quiz.solved && id === quiz.questions[quiz.index]) return
          resetHistory()
          set({ steps: [], removed: [...removed, id], selection: null, hovered: null, ...(quiz && { quiz: { ...quiz, wrongId: null } }) })
        },
        restoreAll: () => set({ removed: [] }),
        setHovered: (hovered) => set({ hovered }),
        selectPart: (selection) => {
          const { quiz } = get()
          if (!quiz) return set({ ...(get().selection ? {} : remember()), selection, ...activate(selection.id) })
          if (quiz.solved || quiz.index >= quiz.questions.length) return
          if (selection.id === quiz.questions[quiz.index])
            set({ selection, quiz: { ...quiz, solved: true, wrongId: null, correctCount: quiz.correctCount + (quiz.hadMistake ? 0 : 1) } })
          else set({ quiz: { ...quiz, wrongId: selection.id, hadMistake: true } })
        },
        openPart: (id) => {
          if (get().selection?.id === id) return
          const step = remember()
          set((s) => ({
            ...step, ...activate(id), selection: { id }, hovered: null, camera: camera(id), sex: findPart(id).sex ?? s.sex,
            ...(systemOf(id) === s.system
              ? { removed: s.removed.filter((x) => x !== id) }
              : { system: systemOf(id), removed: [], ...(systemOf(id) !== 'organs' && { activity: null }) }),
          }))
        },
        closePart: () => { resetHistory(); set({ steps: [], selection: null }) },
        goBack: () => { if (currentDepth()) stepBack(); else set({ selection: null }) },
        showWholeModel: () => set({ camera: camera(null) }),
        startQuiz: () => {
          resetHistory()
          const questions = shuffle(quizPool(get().system, get().level, get().sex)).slice(0, QUESTIONS_PER_QUIZ).map((d) => d.id)
          set({
            steps: [], selection: null, hovered: null, activity: null, removed: [], camera: camera(null),
            quiz: { questions, index: 0, correctCount: 0, wrongId: null, hadMistake: false, solved: false },
          })
        },
        quitQuiz: () => set({ quiz: null, selection: null, removed: [], camera: camera(null) }),
        revealAnswer: () => {
          const { quiz } = get()
          if (!quiz) return
          const id = quiz.questions[quiz.index]
          set({ selection: { id }, camera: camera(id), quiz: { ...quiz, solved: true, hadMistake: true, wrongId: null } })
        },
        nextQuestion: () => {
          const { quiz } = get()
          if (!quiz) return
          set({
            selection: null, removed: [], camera: camera(null),
            quiz: { ...quiz, index: quiz.index + 1, wrongId: null, hadMistake: false, solved: false },
          })
        },
      }
    },
    { name: 'telopis', merge: (saved, initial) => ({ ...initial, ...onlyValid(saved) }), partialize: ({ level, script, tutorOn, character, voiceOn }) => ({ level, script, tutorOn, character, voiceOn }) },
  ),
)

// The browser's back button returns from the model to the landing page instead of leaving the app.
addEventListener('hashchange', () => {
  const onLanding = location.hash !== '#atlas'
  useAppState.setState(onLanding ? { onLanding, steps: [], selection: null, quiz: null, activity: null, hovered: null } : { onLanding })
})

trackHistory((depth) => {
  const { steps, selection, system, sex, removed, camera, quiz, paused } = useAppState.getState()
  const step = steps[depth]
  if (!step || quiz) return false
  // The current view is kept, so that the browser's forward button works too.
  const next = [...steps]
  if (next.length === depth + 1) next.push({ selection, system, sex, removed })
  const id = step.selection?.id ?? null
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches
  useAppState.setState({
    ...step, steps: next, hovered: null, camera: { id, seq: camera.seq + 1 },
    activity: id && animatedParts.has(id) && !paused && !reducedMotion ? 'rest' : null,
  })
  return true
})
