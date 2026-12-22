import { useEffect, useMemo, useRef, useState } from 'react'
import { findPart, content, systemOf, type BodyPart } from '../content'
import { currentDepth } from '../history'
import { describePart, animatedParts } from '../content/activity'
import { useAppState } from '../state'
import { useScript, toCyrillic } from '../script'
import { Tutor, useWideScreen } from './Tutor'
import { Quiz } from './Quiz'
import { TutorPicker, TutorInvite } from './TutorPicker'
import { Credits } from './Credits'

const stripDiacritics = (s: string) => s.toLowerCase().replaceAll('đ', 'dj').normalize('NFD').replace(/[\u0300-\u036f]/g, '')

function matches(d: BodyPart, query: string) {
  const u = query.trim()
  return [d.name, d.latin].some((n) => stripDiacritics(n).includes(stripDiacritics(u)))
    || toCyrillic(d.name).toLowerCase().includes(u.toLowerCase())
}

const TEXT = {
  skeleton: { title: 'Klikni na kost', example: 'npr. butna kost ili femur' },
  muscles: { title: 'Klikni na mišić', example: 'npr. biceps ili triceps' },
  organs: { title: 'Klikni na organ', example: 'npr. srce ili cor' },
}

function PartList() {
  const t = useScript()
  const system = useAppState((s) => s.system)
  const { openPart, setHovered, startQuiz } = useAppState.getState()
  const [query, setQuery] = useState('')
  const categories = useMemo(() => {
    const m = new Map<string, BodyPart[]>()
    for (const d of content[system]) if (matches(d, query)) m.set(d.category, [...(m.get(d.category) ?? []), d])
    return [...m]
  }, [system, query])

  return (
    <>
      <h2 className="display pt-3 text-4xl md:pt-0">{t(TEXT[system].title)}</h2>
      <p className="mt-2 text-muted">{t('Prevuci da okreneš model, a točkićem ili sa dva prsta ga približi.')}</p>
      <div className="mt-5"><TutorPicker /></div>
      <label className="mt-5 block">
        <span className="font-semibold">{t('Pretraži')}</span>
        <input type="search" value={query} onChange={(e) => setQuery(e.target.value)}
          placeholder={t(TEXT[system].example)}
          className="mt-1 h-12 w-full border-2 border-ink/50 bg-white px-3 placeholder:text-muted" />
      </label>
      {/* The quiz is deliberately quiet: learn first, then test. */}
      <button type="button" onClick={startQuiz} className="mt-1 min-h-11 text-muted underline underline-offset-4 hover:text-ink">
        {t('Proveri znanje u kvizu')}
      </button>
      {categories.length === 0 && (
        <p className="mt-6">{t('Nema dela sa tim nazivom. Proveri kako je napisan ili pogledaj drugi sistem.')}</p>
      )}
      {categories.map(([category, parts]) => (
        <section key={category} className="mt-4 mb-7">
          <h3 className="display text-2xl">{t(category)}</h3>
          <ul className="mt-1">
            {parts.map((d) => (
              <li key={d.id} className="border-t border-ink/15">
                <button type="button" onClick={() => openPart(d.id)}
                  onPointerEnter={() => setHovered(d.id)} onPointerLeave={() => setHovered(null)}
                  className="flex min-h-11 w-full items-center px-1 text-left hover:bg-yellow/40">
                  {t(d.name)}
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </>
  )
}

function BackButton({ className }: { className: string }) {
  const t = useScript()
  const previousId = useAppState((s) => s.steps[currentDepth() - 1]?.selection?.id)
  return (
    <button type="button" onClick={useAppState.getState().goBack} title={previousId && t(findPart(previousId).name)}
      className={`min-h-11 text-muted underline underline-offset-4 hover:text-ink ${className}`}>
      {t('Nazad')}{previousId && <span className="max-md:sr-only"> {t(BACK_TO[systemOf(previousId)])}</span>}
    </button>
  )
}

const BACK_TO = { skeleton: 'na kost', muscles: 'na mišić', organs: 'na organ' }

function PartDetails({ part }: { part: BodyPart }) {
  const t = useScript()
  const level = useAppState((s) => s.level)
  const tutorOn = useAppState((s) => s.tutorOn)
  const activity = useAppState((s) => s.activity)
  const asking = useAppState((s) => s.asking)
  const { openPart, removePart } = useAppState.getState()
  // Without room beside the model, the tutor comes first and the choice of tutor moves down.
  const wide = useWideScreen()
  return (
    <article>
      <BackButton className="mb-3 max-md:hidden" />
      {wide && <div className="mb-6"><TutorPicker quietTitle /></div>}
      <div className="flex items-start justify-between gap-3 pt-1 md:pt-0">
        <h2 className="display text-3xl md:text-5xl">{t(part.name)}</h2>
        <BackButton className="-mt-1 flex-none md:hidden" />
      </div>
      <p lang="la" className={`italic text-muted md:mt-2 md:text-lg ${asking ? 'invisible' : ''}`}>{part.latin}</p>
      {tutorOn ? <Tutor place="panel" /> : <p className="mt-3 text-xl leading-relaxed md:mt-6">{t(describePart(part, level, activity))}</p>}
      {!tutorOn && <TutorInvite />}
      {!wide && <div className="mt-6"><TutorPicker /></div>}
      <p className={`mt-6 border-l-4 border-yellow pl-3 ${asking ? 'invisible' : ''}`}>{t('U telu odraslog čoveka:')} <strong>{t(part.count)}</strong></p>
      {activity && animatedParts.has(part.id) && (
        <p className="mt-4 text-muted">{t('Prikaz rada je pojednostavljen, a brojevi su okvirni i važe za odraslu osobu.')}</p>
      )}
      <button type="button" onClick={() => removePart(part.id)} className="mt-6 min-h-12 w-full border-2 border-board px-5 text-lg font-semibold hover:bg-white">
        {t('Skloni i pogledaj ispod')}
      </button>
      <h3 className="display mt-8 text-2xl">{t('Povezano sa')}</h3>
      <ul className="mt-1">
        {part.related.map((id) => (
          <li key={id} className="border-t border-ink/15">
            <button type="button" onClick={() => openPart(id)} className="flex min-h-11 w-full items-center px-1 text-left hover:bg-yellow/40">
              {t(findPart(id).name)}
            </button>
          </li>
        ))}
      </ul>
    </article>
  )
}

export function Panel() {
  const selection = useAppState((s) => s.selection)
  const quiz = useAppState((s) => s.quiz)
  const frame = useRef<HTMLDivElement>(null)
  useEffect(() => { frame.current?.scrollTo(0, 0) }, [selection?.id, quiz?.index])
  return (
    <div ref={frame} className="panel-scroll min-h-0 flex-1 overflow-y-auto px-4 pt-1 pb-10 md:pt-5 md:px-8">
      {quiz ? <Quiz quiz={quiz} /> : selection ? <PartDetails part={findPart(selection.id)} /> : <PartList />}
      <Credits className="mt-10 block text-muted md:hidden" />
    </div>
  )
}
