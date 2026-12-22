import { useAppState, type TutorId } from '../state'
import { useScript } from '../script'
import { Character } from './Character'

const OPTIONS: [TutorId | 'none', string][] = [['female', 'Nastavnica'], ['male', 'Nastavnik'], ['none', 'Samo tekst']]

/** Choice of who explains, with faces. The title can be hidden where space is tight, but stays for screen readers. */
export function TutorPicker({ quietTitle }: { quietTitle?: boolean }) {
  const t = useScript()
  const character = useAppState((s) => s.character)
  const tutorOn = useAppState((s) => s.tutorOn)
  const { setTutorOn, setCharacter } = useAppState.getState()
  const selected = tutorOn ? character : 'none'
  return (
    <fieldset className="tutor-picker">
      <legend className={`mb-2 text-lg font-semibold ${quietTitle ? 'max-md:sr-only' : ''}`}>{t('Ko da ti objasni?')}</legend>
      <div className="grid grid-cols-[1fr_1fr_auto] gap-1.5 md:grid-cols-3 md:gap-2">
        {OPTIONS.map(([v, name]) => (
          <button key={v} type="button" aria-pressed={v === selected}
            onClick={() => { setTutorOn(v !== 'none'); if (v !== 'none') setCharacter(v) }}
            className={`flex min-h-13 items-center gap-0.5 overflow-hidden border-2 pr-1.5 text-left text-[0.8125rem] leading-tight md:min-h-28 md:flex-col md:justify-end md:gap-0 md:p-0 md:text-center md:text-base ${
              v === selected ? 'border-ink bg-yellow font-bold' : 'border-ink/25 bg-white hover:border-ink'}`}>
            {v === 'none'
              ? <svg viewBox="0 0 40 40" className="h-8 w-8 flex-none md:mb-2 md:h-12 md:w-12" aria-hidden="true">
                  <path d="M9 11h22M9 18h22M9 25h22M9 32h13" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
                </svg>
              : <Character who={v} headOnly mood="explaining" speaking={false} className="h-12 w-9 flex-none self-end md:h-18 md:w-20 md:self-center" />}
            <span className="md:w-full md:py-1.5">
              {v === 'none' ? <><span className="md:hidden">{t('Tekst')}</span><span className="max-md:hidden">{t(name)}</span></> : t(name)}
            </span>
          </button>
        ))}
      </div>
    </fieldset>
  )
}

/** A reminder next to plain text that there is more than reading. */
export function TutorInvite() {
  const t = useScript()
  const character = useAppState((s) => s.character)
  const { setTutorOn } = useAppState.getState()
  return (
    <button type="button" onClick={() => setTutorOn(true)} className="tutor-picker mt-5 flex w-full items-end gap-3 border-2 border-ink/25 bg-white pr-4 text-left hover:border-ink">
      <Character who={character} headOnly mood="explaining" speaking={false} className="h-20 w-20 flex-none" />
      <span className="self-center py-3">
        <strong className="block text-lg">{t('Ne moraš samo da čitaš')}</strong>
        <span className="underline underline-offset-4">{t(character === 'female' ? 'Neka ti objasni nastavnica' : 'Neka ti objasni nastavnik')}</span>
      </span>
    </button>
  )
}
