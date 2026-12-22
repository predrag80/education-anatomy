import type { Questions } from './types'
import { skeletonQuestions } from './skeleton'
import { muscleQuestions } from './muscles'
import { organQuestions } from './organs'

export const questions: Questions = { ...skeletonQuestions, ...muscleQuestions, ...organQuestions }
