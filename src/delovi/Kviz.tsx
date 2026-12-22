import { nadjiDeo } from '../sadrzaj'
import { useStanje, type Kviz as TipKviza } from '../stanje'
import { usePismo } from '../pismo'

const dugme = 'min-h-12 w-full px-5 text-lg font-semibold'

export function Kviz({ kviz }: { kviz: TipKviza }) {
  const t = usePismo()
  const nivo = useStanje((s) => s.nivo)
  const { pocniKviz, prekiniKviz, pokazi, sledece, skloni } = useStanje.getState()
  const ukupno = kviz.pitanja.length

  if (kviz.redni >= ukupno)
    return (
      <div aria-live="polite">
        <h2 className="natpis text-5xl">{t(`Tačno iz prve: ${kviz.tacnih} od ${ukupno}`)}</h2>
        <p className="mt-4 text-xl">
          {t(kviz.tacnih === ukupno ? 'Svi delovi su pronađeni bez greške.' : 'Ponovi kviz ili prvo još malo istraži model.')}
        </p>
        <button type="button" onClick={pocniKviz} className={`${dugme} mt-8 bg-tabla text-kreda hover:bg-tabla-tamna`}>{t('Ponovi kviz')}</button>
        <button type="button" onClick={prekiniKviz} className={`${dugme} mt-3 border-2 border-tabla hover:bg-white`}>{t('Istraži model')}</button>
      </div>
    )

  const deo = nadjiDeo(kviz.pitanja[kviz.redni])
  return (
    <div>
      <div className="flex items-center justify-between">
        <p className="text-sivo">{t(`Pitanje ${kviz.redni + 1} od ${ukupno}`)}</p>
        <button type="button" onClick={prekiniKviz} className="min-h-11 text-sivo underline underline-offset-4 hover:text-mastilo">{t('Prekini kviz')}</button>
      </div>
      <progress max={ukupno} value={kviz.redni} aria-label={t('Napredak')} className="napredak mt-2" />
      <p className="mt-7 text-xl">{t('Pronađi na modelu:')}</p>
      <h2 className="natpis mt-1 text-5xl">{t(deo.naziv)}</h2>
      {nivo === 'srednja' && <p lang="la" className="mt-2 text-lg italic text-sivo">{deo.latinski}</p>}
      <div aria-live="assertive" className="mt-6 min-h-20 text-xl leading-relaxed">
        {kviz.pogresan && (
          <div className="border-l-4 border-pogresno pl-3">
            <p>{t(`To je: ${nadjiDeo(kviz.pogresan).naziv}. Pokušaj ponovo.`)}</p>
            <button type="button" onClick={() => skloni(kviz.pogresan!)} className="min-h-11 text-base underline underline-offset-4">
              {t('Skloni ga i pogledaj ispod')}
            </button>
          </div>
        )}
        {kviz.reseno && (
          <p className="border-l-4 border-zuta pl-3"><strong>{t(kviz.gresio ? 'Evo gde je.' : 'Tačno.')}</strong> {t(deo[nivo])}</p>
        )}
      </div>
      {kviz.reseno
        ? <button type="button" onClick={sledece} className={`${dugme} mt-6 bg-tabla text-kreda hover:bg-tabla-tamna`}>
            {t(kviz.redni + 1 === ukupno ? 'Vidi rezultat' : 'Sledeće pitanje')}
          </button>
        : <button type="button" onClick={pokazi} className={`${dugme} mt-6 border-2 border-tabla hover:bg-white`}>{t('Pokaži mi')}</button>}
    </div>
  )
}
