/** [question, correct answer, wrong, wrong, explanation]. The answers are shuffled when shown. */
export type Entry = [question: string, correct: string, wrong1: string, wrong2: string, explanation: string]
export type Questions = Record<string, { elementary: Entry; high: Entry }>
