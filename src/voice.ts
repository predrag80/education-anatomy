import { useEffect, useState } from 'react'
import { toCyrillic } from './script'
import { recordingId } from './phrases'
import type { TutorId } from './state'

type PartList = Partial<Record<TutorId, string[]>>
const folder = `${import.meta.env.BASE_URL}voice/`
let recordings: Record<TutorId, Set<string>> = { male: new Set(), female: new Set() }
const loaded = fetch(`${folder}index.json`)
  .then((r) => r.json() as Promise<PartList>)
  .then((s) => { recordings = { male: new Set(s.male), female: new Set(s.female) } })
  .catch(() => { /* The recordings have not been made yet. */ })

const supported = typeof window !== 'undefined' && 'speechSynthesis' in window

/** Only a real Serbian voice. Croatian and Bosnian are deliberately not used. */
function serbianVoice(who: TutorId) {
  if (!supported) return null
  const serbianVoices = speechSynthesis.getVoices().filter((g) => /^sr\b/i.test(g.lang))
  // Edge has both voices, so each character gets its own.
  const name = who === 'female' ? /sophie|sofija|female/i : /nicholas|nikola|\bmale/i
  return serbianVoices.find((g) => name.test(g.name)) ?? serbianVoices[0] ?? null
}

const hasRecordings = (parts: string[], who: TutorId) => parts.every((d) => recordings[who].has(recordingId(d)))

/** Whether this text can be read in Serbian: from a recording, or by a Serbian voice on the device. */
export function useCanSpeak(parts: string[], who: TutorId) {
  const [, refresh] = useState(0)
  useEffect(() => {
    let alive = true
    const onChange = () => { if (alive) refresh((n) => n + 1) }
    void loaded.then(onChange)
    if (supported) speechSynthesis.addEventListener('voiceschanged', onChange)
    return () => { alive = false; if (supported) speechSynthesis.removeEventListener('voiceschanged', onChange) }
  }, [])
  return hasRecordings(parts, who) || serbianVoice(who) !== null
}

let audio: HTMLAudioElement | null = null

/**
 * Reads the parts, then the offered answers if the same voice can read them. Returns a function that stops reading.
 * `onAnswer` reports which answer is being read.
 */
export function readAloud(parts: string[], answers: string[], who: TutorId, onAnswer: (o: string | null) => void, end: () => void) {
  let cancelled = false
  const notify = (i: number) => { if (!cancelled) onAnswer(answers[i - parts.length] ?? null) }
  const urls: string[] = []
  if (hasRecordings(parts, who)) {
    // One element for all recordings: the iPhone only allows sound from an element already played by a tap.
    const a = (audio ??= new Audio())
    const sequence = hasRecordings(answers, who) ? [...parts, ...answers] : parts
    void (async () => {
      try {
        const audioUrls = await Promise.all(sequence.map(async (d) => {
          const r = await fetch(`${folder}${who}/${recordingId(d)}.mp3`)
          if (!r.ok) throw new Error(`Recording not available (${r.status})`)
          return URL.createObjectURL(await r.blob())
        }))
        urls.push(...audioUrls)
        for (const [i, url] of audioUrls.entries()) {
          if (cancelled) return
          notify(i)
          await new Promise<void>((done, failed) => {
            a.onended = a.onpause = () => done()
            a.onerror = () => failed(new Error('The recording cannot be played'))
            a.src = url
            a.play().catch(failed)
          })
        }
      } catch (e) {
        if (!cancelled) console.warn(e)
      } finally {
        if (cancelled) urls.forEach((x) => URL.revokeObjectURL(x))
        else end()
      }
    })()
  } else {
    const voice = serbianVoice(who)
    if (!voice) { end(); return () => {} }
    speechSynthesis.cancel()
    const sequence = [...parts, ...answers]
    sequence.forEach((d, i) => {
      const r = new SpeechSynthesisUtterance(toCyrillic(d))
      r.voice = voice
      r.lang = voice.lang
      r.rate = 0.95
      r.onstart = () => notify(i)
      const finished = () => { if (!cancelled) end() }
      r.onerror = finished
      if (i === sequence.length - 1) r.onend = finished
      speechSynthesis.speak(r)
    })
  }
  return () => {
    cancelled = true
    audio?.pause()
    if (supported) speechSynthesis.cancel()
    urls.forEach((x) => URL.revokeObjectURL(x))
  }
}
