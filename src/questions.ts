import { COUNT_OPTIONS, SHORT_QUESTIONS } from './phrases'
import { content, systemOf, type BodyPart, type Level } from './content'
import { questions } from './content/questions'

export interface Question { text: string; answers: string[]; correct: string; latin: boolean; explanation?: string }

function sample<T>(items: T[], n: number) {
  const a = [...items]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a.slice(0, n)
}

/** A question to think about, written specifically for this part and level. */
export function thinkingQuestion(part: BodyPart, level: Level): Question {
  const [text, correct, n1, n2, explanation] = questions[part.id][level]
  return { text, correct, explanation, latin: false, answers: sample([correct, n1, n2], 3) }
}

/** Makes a short question from existing content, with exactly one correct answer. */
export function makeQuestion(part: BodyPart, level: Level): Question {
  const system = content[systemOf(part.id)]
  const build = (text: string, correct: string, others: string[], latin = false): Question =>
    ({ text, correct, latin, answers: sample([correct, ...sample(others, 2)], 3) })

  if (level === 'high')
    return build(SHORT_QUESTIONS.latin, part.latin,
      system.filter((d) => d.latin !== part.latin && d.category === part.category).map((d) => d.latin)
        .concat(system.filter((d) => d.category !== part.category).map((d) => d.latin)).slice(0, 6), true)

  if (/^\d+$/.test(part.count) && part.count !== '1')
    return build(SHORT_QUESTIONS.count, part.count,
      COUNT_OPTIONS.filter((b) => b !== part.count))

  return build(SHORT_QUESTIONS.category, part.category, [...new Set(system.map((d) => d.category))].filter((g) => g !== part.category))
}
