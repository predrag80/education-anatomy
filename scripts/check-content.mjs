// Checks that every part of the 3D model has a description, and vice versa. Usage: npm run check
import { readFileSync } from 'node:fs'
import { skeleton } from '../src/content/skeleton.ts'
import { muscles } from '../src/content/muscles.ts'
import { organs } from '../src/content/organs.ts'
import { skeletonQuestions } from '../src/content/questions/skeleton.ts'
import { muscleQuestions } from '../src/content/questions/muscles.ts'
import { organQuestions } from '../src/content/questions/organs.ts'

const modelMap = JSON.parse(readFileSync(new URL('./model-map.json', import.meta.url), 'utf8'))
const all = new Set([...skeleton, ...muscles, ...organs].map((d) => d.id))
const errors = []
for (const [system, entries] of Object.entries({ skeleton, muscles, organs })) {
  const inModelMap = new Set(Object.keys(modelMap[system]))
  // Reads the names straight from the .glb file, because that is what the app displays.
  const glb = readFileSync(new URL(`../public/models/${system}.glb`, import.meta.url))
  const json = JSON.parse(glb.subarray(20, 20 + glb.readUInt32LE(12)).toString())
  const inGlb = new Set(json.nodes.map((n) => n.name.split('__')[0]))
  for (const id of inModelMap) if (!inGlb.has(id)) errors.push(`${system}: "${id}" is in the map but not in the .glb file`)
  const sexInGlb = new Map(json.nodes.map((n) => n.name.split('__')).map(([id, , sex]) => [id, sex]))
  const inContent = new Set(entries.map((d) => d.id))
  if (inContent.size !== entries.length) errors.push(`${system}: an id is repeated`)
  for (const id of inGlb) if (!inContent.has(id)) errors.push(`${system}: "${id}" has no description`)
  for (const d of entries) {
    if (!inGlb.has(d.id)) errors.push(`${system}: "${d.id}" does not exist in the model`)
    if (d.sex && sexInGlb.get(d.id) !== d.sex) errors.push(`${d.id}: sex differs between the description and the model`)
    for (const v of d.related) if (!all.has(v)) errors.push(`${d.id}: unknown related part "${v}"`)
  }
}
const pairs = [[skeleton, skeletonQuestions], [muscles, muscleQuestions], [organs, organQuestions]]
let questionCount = 0
for (const [entries, questions] of pairs) {
  for (const id of Object.keys(questions)) if (!entries.some((d) => d.id === id)) errors.push(`question for unknown part "${id}"`)
  for (const { id } of entries)
    for (const level of ['elementary', 'high']) {
      const p = questions[id]?.[level]
      if (!p) { errors.push(`${id}: no question for level ${level}`); continue }
      questionCount++
      if (p.length !== 5 || p.some((x) => !x.trim())) errors.push(`${id}/${level}: question is incomplete`)
      if (new Set(p.slice(1, 4)).size !== 3) errors.push(`${id}/${level}: answers are repeated`)
    }
}
// Stray Cyrillic letters in Latin text look the same, but break search and transliteration.
const allText = JSON.stringify([skeleton, muscles, organs, pairs.map((p) => p[1])])
if (/[\u0400-\u04ff]/.test(allText)) errors.push(`Cyrillic letter in text: ${allText.match(/.{15}[\u0400-\u04ff].{5}/)?.[0]}`)
if (errors.length) { console.error(errors.join('\n')); process.exit(1) }
console.log(`OK: ${skeleton.length} skeleton parts, ${muscles.length} muscles and ${organs.length} organs, ${questionCount} questions.`)
