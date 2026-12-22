// Records all texts with a Serbian voice and stores them in public/voice.
//   npm run record-voice -- --sample   only the thigh bone, to hear how it sounds
//   npm run record-voice               everything not yet recorded or changed since
//   npm run record-voice -- --answers  the same, plus the multiple-choice answers
//   npm run record-voice -- --usage    only shows this month's usage and what is missing
// The key is read from .env.local (see .env.example). Can be interrupted and restarted; it continues where it stopped.
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, unlinkSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { skeleton } from '../src/content/skeleton.ts'
import { muscles } from '../src/content/muscles.ts'
import { organs } from '../src/content/organs.ts'
import { runningTexts } from '../src/content/activity.ts'
import { skeletonQuestions } from '../src/content/questions/skeleton.ts'
import { muscleQuestions } from '../src/content/questions/muscles.ts'
import { organQuestions } from '../src/content/questions/organs.ts'
import { COUNT_OPTIONS, SHORT_QUESTIONS, TRY_AGAIN, WELL_DONE, recordingId, PRAISE } from '../src/phrases.ts'

const VOICES = { female: 'sr-Latn-RS-SophieNeural', male: 'sr-Latn-RS-NicholasNeural' }
const output = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'voice')
const sampleOnly = process.argv.includes('--sample')
const withAnswers = process.argv.includes('--answers')
const usageOnly = process.argv.includes('--usage')
const { AZURE_SPEECH_KEY: key, AZURE_SPEECH_REGION: region, AZURE_SPEECH_URL } = process.env

// The Azure portal does not always show the character count, so the script tracks it. It counts the whole request
// including markup, which is the most Azure can bill. The real number is therefore probably lower.
const LIMIT = 500_000
const STOP_AT = 480_000
const usageFile = join(output, '..', '..', '.voice-usage.local')
const month = new Date().toISOString().slice(0, 7)
const usage = existsSync(usageFile) ? JSON.parse(readFileSync(usageFile, 'utf8')) : {}
usage[month] ??= 0
const count = (n) => n.toLocaleString('en-US')
const status = () => `At most ${count(usage[month])} of ${count(LIMIT)} free characters used this month.`

if (!usageOnly && (!key || !region)) {
  console.error('The key is missing. Copy .env.example to .env.local and fill in AZURE_SPEECH_KEY and AZURE_SPEECH_REGION.')
  process.exit(1)
}
const url = AZURE_SPEECH_URL ?? `https://${region}.tts.speech.microsoft.com/cognitiveservices/v1`

const questions = { ...skeletonQuestions, ...muscleQuestions, ...organQuestions }
const texts = new Set([PRAISE, WELL_DONE, TRY_AGAIN, ...Object.values(SHORT_QUESTIONS)])
const answers = new Set(sampleOnly ? [] : COUNT_OPTIONS)
for (const d of [...skeleton, ...muscles, ...organs]) {
  if (sampleOnly && d.id !== 'femur') continue
  for (const level of ['elementary', 'high']) {
    texts.add(d[level])
    if (runningTexts[d.id]) texts.add(runningTexts[d.id][level])
    const [question, correct, wrong1, wrong2, explanation] = questions[d.id][level]
    texts.add(question).add(explanation)
    answers.add(correct).add(wrong1).add(wrong2)
  }
  answers.add(d.category)
  if (/^\d+$/.test(d.count)) answers.add(d.count)
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const xml = (s) => s.replace(/[<>&'"]/g, (c) => `&#${c.charCodeAt(0)};`)

const request = (text, voice) =>
  `<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xml:lang="sr-Latn-RS"><voice name="${voice}"><prosody rate="-6%">${xml(text)}</prosody></voice></speak>`

async function record(text, voice) {
  const body = request(text, voice)
  if (usage[month] + body.length > STOP_AT)
    throw new Error('Close to the monthly limit, so recording has stopped. Finished recordings are kept; run the same command next month to continue.')
  for (let attempt = 1; ; attempt++) {
    const r = await fetch(url, {
      method: 'POST',
      headers: {
        'Ocp-Apim-Subscription-Key': key,
        'Content-Type': 'application/ssml+xml',
        'X-Microsoft-OutputFormat': 'audio-24khz-48kbitrate-mono-mp3',
        'User-Agent': 'telopis',
      },
      body,
    }).catch((e) => ({ ok: false, status: 0, statusText: e.message, headers: new Headers() }))
    if (r.ok) {
      const b = Buffer.from(await r.arrayBuffer())
      if (b.length) {
        usage[month] += body.length
        return b
      }
    }
    if (r.status === 401 || r.status === 403) throw new Error('Azure rejects the key. Check AZURE_SPEECH_KEY and AZURE_SPEECH_REGION in .env.local.')
    if (r.status === 400) throw new Error(`Azure rejects the request for voice ${voice}. Check that region "${region}" offers it.`)
    if (attempt >= 8) throw new Error(`Azure is not responding (${r.status} ${r.statusText ?? ''}). Run the command again; it continues where it stopped.`)
    // 429 means the free tier has reached its requests-per-minute limit.
    await sleep((Number(r.headers.get('retry-after')) || Math.min(60, 4 * attempt)) * 1000)
  }
}

const allTexts = new Set([...texts, ...answers])
const all = new Map([...allTexts].map((t) => [recordingId(t), t]))
const baseTexts = new Map([...texts].map((t) => [recordingId(t), t]))
const answerTexts = new Map([...all].filter(([o]) => !baseTexts.has(o)))
const required = withAnswers ? all : baseTexts
if (all.size !== allTexts.size) throw new Error('Two texts have the same recording id.')

const onDisk = (who) => readdirSync(join(output, who)).filter((f) => f.endsWith('.mp3')).map((f) => f.slice(0, -4))
const writeManifest = () =>
  writeFileSync(join(output, 'index.json'), JSON.stringify(Object.fromEntries(Object.keys(VOICES).map((who) => [who, onDisk(who)]))))

// The first time there is no usage file, so usage is estimated from the recordings made this month.
if (!existsSync(usageFile))
  for (const [who, voice] of Object.entries(VOICES))
    for (const [o, t] of all) {
      const file = join(output, who, `${o}.mp3`)
      if (existsSync(file) && statSync(file).mtime.toISOString().startsWith(month)) usage[month] += request(t, voice).length
    }

if (usageOnly) {
  console.log(status())
  for (const [name, group] of [['Descriptions and questions', baseTexts], ['Multiple-choice answers', answerTexts]]) {
    let missing = 0, chars = 0
    for (const [who, voice] of Object.entries(VOICES))
      for (const [o, t] of group) if (!existsSync(join(output, who, `${o}.mp3`))) { missing++; chars += request(t, voice).length }
    console.log(`${name}: ${missing ? `${missing} recordings left, at most ${count(chars)} characters` : 'all recorded'}.`)
  }
  process.exit(0)
}

for (const who of Object.keys(VOICES)) mkdirSync(join(output, who), { recursive: true })
const save = () => { writeManifest(); writeFileSync(usageFile, JSON.stringify(usage)) }
// The manifest and usage stay correct even after Ctrl+C.
process.on('SIGINT', () => { save(); console.log(`\nInterrupted. ${status()}`); process.exit(130) })
let added = 0
try {
  for (const [who, voice] of Object.entries(VOICES)) {
    const missing = [...required].filter(([o]) => !existsSync(join(output, who, `${o}.mp3`)))
    console.log(`${who}: ${missing.length} to record, ${required.size - missing.length} already there`)
    for (const [i, [id, text]] of missing.entries()) {
      writeFileSync(join(output, who, `${id}.mp3`), await record(text, voice))
      added++
      if ((i + 1) % 25 === 0) { save(); console.log(`  ${i + 1} of ${missing.length}`) }
    }
    if (!sampleOnly)
      for (const o of onDisk(who)) if (!all.has(o)) unlinkSync(join(output, who, `${o}.mp3`)) // the text no longer exists
  }
} catch (e) {
  console.error(e.message)
  process.exitCode = 1
} finally {
  save()
  console.log(`Recorded: ${added}. ${status()}`)
}
