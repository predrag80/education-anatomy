import { useStanje, type Ko } from '../stanje'
import { usePismo } from '../pismo'
import { Lik } from './Lik'

const OPCIJE: [Ko | 'niko', string][] = [['nastavnica', 'Nastavnica'], ['nastavnik', 'Nastavnik'], ['niko', 'Samo tekst']]

/** Izbor ko objašnjava, sa licima. Naslov može da se sakrije gde nema mesta, ali ostaje za čitače ekrana. */
export function IzborTutora({ tihNaslov }: { tihNaslov?: boolean }) {
  const t = usePismo()
  const lik = useStanje((s) => s.lik)
  const nastavnik = useStanje((s) => s.nastavnik)
  const { postaviNastavnika, postaviLik } = useStanje.getState()
  const izabrano = nastavnik ? lik : 'niko'
  return (
    <fieldset className="tutor">
      <legend className={`mb-2 text-lg font-semibold ${tihNaslov ? 'max-md:sr-only' : ''}`}>{t('Ko da ti objasni?')}</legend>
      <div className="grid grid-cols-[1fr_1fr_auto] gap-1.5 md:grid-cols-3 md:gap-2">
        {OPCIJE.map(([v, naziv]) => (
          <button key={v} type="button" aria-pressed={v === izabrano}
            onClick={() => { postaviNastavnika(v !== 'niko'); if (v !== 'niko') postaviLik(v) }}
            className={`flex min-h-13 items-center gap-0.5 overflow-hidden border-2 pr-1.5 text-left text-[0.8125rem] leading-tight md:min-h-28 md:flex-col md:justify-end md:gap-0 md:p-0 md:text-center md:text-base ${
              v === izabrano ? 'border-mastilo bg-zuta font-bold' : 'border-mastilo/25 bg-white hover:border-mastilo'}`}>
            {v === 'niko'
              ? <svg viewBox="0 0 40 40" className="h-8 w-8 flex-none md:mb-2 md:h-12 md:w-12" aria-hidden="true">
                  <path d="M9 11h22M9 18h22M9 25h22M9 32h13" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
                </svg>
              : <Lik ko={v} glava raspolozenje="objasnjava" govori={false} className="h-12 w-9 flex-none self-end md:h-18 md:w-20 md:self-center" />}
            <span className="md:w-full md:py-1.5">
              {v === 'niko' ? <><span className="md:hidden">{t('Tekst')}</span><span className="max-md:hidden">{t(naziv)}</span></> : t(naziv)}
            </span>
          </button>
        ))}
      </div>
    </fieldset>
  )
}

/** Podsetnik uz običan tekst da ne mora samo da se čita. */
export function PozivTutora() {
  const t = usePismo()
  const lik = useStanje((s) => s.lik)
  const { postaviNastavnika } = useStanje.getState()
  return (
    <button type="button" onClick={() => postaviNastavnika(true)} className="tutor mt-5 flex w-full items-end gap-3 border-2 border-mastilo/25 bg-white pr-4 text-left hover:border-mastilo">
      <Lik ko={lik} glava raspolozenje="objasnjava" govori={false} className="h-20 w-20 flex-none" />
      <span className="self-center py-3">
        <strong className="block text-lg">{t('Ne moraš samo da čitaš')}</strong>
        <span className="underline underline-offset-4">{t(lik === 'nastavnica' ? 'Neka ti objasni nastavnica' : 'Neka ti objasni nastavnik')}</span>
      </span>
    </button>
  )
}
