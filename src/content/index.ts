import type { BodyPart, Level, Sex, System } from './types'
import { skeleton } from './skeleton'
import { muscles } from './muscles'
import { organs } from './organs'

export type { BodyPart, Level, Sex, System }
export const content: Record<System, BodyPart[]> = { skeleton, muscles, organs }

const byId = new Map<string, { part: BodyPart; system: System }>()
for (const system of Object.keys(content) as System[])
  for (const part of content[system]) byId.set(part.id, { part, system })

export const findPart = (id: string) => byId.get(id)!.part
export const systemOf = (id: string) => byId.get(id)!.system

/** "bladder__c__f" → { id: 'bladder', side: 'c', sex: 'f' }. Only parts that differ have a sex. */
export function parseMeshName(name: string) {
  const [id, side, sex] = name.split('__')
  return { id, side, sex: sex as Sex | undefined }
}

export const quizPool = (system: System, level: Level, sex: Sex) =>
  content[system].filter((d) => (level === 'high' || d.easy) && (!d.sex || d.sex === sex))
