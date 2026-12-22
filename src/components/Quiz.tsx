import { findPart } from '../content'
import { useAppState, type Quiz as QuizState } from '../state'
import { useScript } from '../script'

const buttonClass = 'min-h-12 w-full px-5 text-lg font-semibold'

export function Quiz({ quiz }: { quiz: QuizState }) {
  const t = useScript()
  const level = useAppState((s) => s.level)
  const { startQuiz, quitQuiz, revealAnswer, nextQuestion, removePart } = useAppState.getState()
  const total = quiz.questions.length

  if (quiz.index >= total)
    return (
      <div aria-live="polite">
        <h2 className="display text-5xl">{t(`Tačno iz prve: ${quiz.correctCount} od ${total}`)}</h2>
        <p className="mt-4 text-xl">
          {t(quiz.correctCount === total ? 'Svi delovi su pronađeni bez greške.' : 'Ponovi kviz ili prvo još malo istraži model.')}
        </p>
        <button type="button" onClick={startQuiz} className={`${buttonClass} mt-8 bg-board text-chalk hover:bg-board-dark`}>{t('Ponovi kviz')}</button>
        <button type="button" onClick={quitQuiz} className={`${buttonClass} mt-3 border-2 border-board hover:bg-white`}>{t('Istraži model')}</button>
      </div>
    )

  const part = findPart(quiz.questions[quiz.index])
  return (
    <div>
      <div className="flex items-center justify-between">
        <p className="text-muted">{t(`Pitanje ${quiz.index + 1} od ${total}`)}</p>
        <button type="button" onClick={quitQuiz} className="min-h-11 text-muted underline underline-offset-4 hover:text-ink">{t('Prekini kviz')}</button>
      </div>
      <progress max={total} value={quiz.index} aria-label={t('Napredak')} className="progress mt-2" />
      <p className="mt-7 text-xl">{t('Pronađi na modelu:')}</p>
      <h2 className="display mt-1 text-5xl">{t(part.name)}</h2>
      {level === 'high' && <p lang="la" className="mt-2 text-lg italic text-muted">{part.latin}</p>}
      <div aria-live="assertive" className="mt-6 min-h-20 text-xl leading-relaxed">
        {quiz.wrongId && (
          <div className="border-l-4 border-wrong pl-3">
            <p>{t(`To je: ${findPart(quiz.wrongId).name}. Pokušaj ponovo.`)}</p>
            <button type="button" onClick={() => removePart(quiz.wrongId!)} className="min-h-11 text-base underline underline-offset-4">
              {t('Skloni ga i pogledaj ispod')}
            </button>
          </div>
        )}
        {quiz.solved && (
          <p className="border-l-4 border-yellow pl-3"><strong>{t(quiz.hadMistake ? 'Evo gde je.' : 'Tačno.')}</strong> {t(part[level])}</p>
        )}
      </div>
      {quiz.solved
        ? <button type="button" onClick={nextQuestion} className={`${buttonClass} mt-6 bg-board text-chalk hover:bg-board-dark`}>
            {t(quiz.index + 1 === total ? 'Vidi rezultat' : 'Sledeće pitanje')}
          </button>
        : <button type="button" onClick={revealAnswer} className={`${buttonClass} mt-6 border-2 border-board hover:bg-white`}>{t('Pokaži mi')}</button>}
    </div>
  )
}
