import { lazy, Suspense, useEffect } from 'react'
import { useAppState } from './state'
import { useScript } from './script'
import { ErrorBoundary } from './components/ErrorBoundary'
import { Landing } from './components/Landing'
import { Tutor, CursorTooltip } from './components/Tutor'
import { Panel } from './components/Panel'
import { Credits } from './components/Credits'
import { BodyActivity } from './components/BodyActivity'
import { SegmentedControl } from './components/SegmentedControl'
import { Toggle } from './components/Toggle'

const Scene = lazy(() => import('./components/Scene'))

export default function App() {
  const onLanding = useAppState((s) => s.onLanding)
  const script = useAppState((s) => s.script)
  const t = useScript()
  useEffect(() => {
    document.documentElement.lang = script === 'cyrillic' ? 'sr-Cyrl' : 'sr-Latn'
    document.title = t('Telopis: 3D atlas ljudskog tela')
  })
  return onLanding ? <Landing /> : <Atlas />
}

function Atlas() {
  const t = useScript()
  const inQuiz = useAppState((s) => s.quiz !== null)
  const { system, level, script, sex, removed, setSystem, setLevel, setScript, setSex, showWholeModel, restoreAll, goToLanding } = useAppState()

  return (
    <div className="grid h-dvh grid-rows-[48dvh_minmax(0,1fr)] md:grid-cols-[minmax(0,1fr)_25rem] md:grid-rows-1 lg:grid-cols-[minmax(0,1fr)_28rem]">
      <main className="relative flex min-h-0 flex-col overflow-hidden bg-board text-chalk">
        <div className="relative order-2 min-h-0 flex-1 md:absolute md:inset-0">
          <ErrorBoundary fallback={
            <div className="grid h-full place-content-center justify-items-center gap-4 p-8 text-center text-xl">
              <p>{t('3D model ne može da se prikaže. Sve opise možeš da pročitaš u spisku.')}</p>
              <button type="button" onClick={() => location.reload()} className="min-h-11 bg-chalk px-4 text-lg font-semibold text-ink hover:bg-white">{t('Pokušaj ponovo')}</button>
            </div>}>
            <Suspense fallback={<p className="grid h-full place-items-center text-lg">{t('Učitavam model…')}</p>}><Scene /></Suspense>
          </ErrorBoundary>
        </div>
        <header className="z-10 order-1 flex items-center justify-between gap-4 px-4 pt-1 md:pointer-events-none md:absolute md:inset-x-0 md:top-0 md:items-start md:px-8 md:pt-6">
          <h1 className="display text-2xl md:text-5xl">
            <button type="button" onClick={goToLanding} aria-label={t('Telopis, nazad na naslovnu')} className="pointer-events-auto">{t('Telopis')}</button>
          </h1>
          <div className="pointer-events-auto md:w-64">
            <SegmentedControl wide name={t('Sistem')} value={system} onSelect={setSystem}
              options={[['skeleton', t('Skelet')], ['muscles', t('Mišići')], ['organs', t('Organi')]]} />
          </div>
        </header>
        {system === 'organs' && !inQuiz && <BodyActivity />}
        <div className="absolute bottom-3 left-4 z-10 flex flex-col items-start gap-2 md:top-24 md:bottom-auto md:left-8 md:flex-col-reverse">
          {removed.length > 0 && (
            <button type="button" onClick={restoreAll} className="min-h-11 bg-chalk px-4 font-semibold text-ink hover:bg-white">
              {t(`Vrati sklonjeno (${removed.length})`)}
            </button>
          )}
          <button type="button" onClick={showWholeModel} className="min-h-11 border-2 border-chalk/60 bg-board px-4 hover:border-chalk">
            {t('Ceo model')}
          </button>
        </div>
        {system === 'organs' && (
          <div className="absolute right-4 bottom-3 z-10 md:right-8 md:bottom-20">
            <SegmentedControl name={t('Polni organi')} value={sex} onSelect={setSex}
              options={[['m', t('Muški')], ['f', t('Ženski')]]} />
          </div>
        )}
        <Tutor place="scene" />
        <Credits className="absolute right-8 bottom-6 z-10 hidden max-w-80 text-right text-chalk/80 hover:text-chalk md:block" />
      </main>
      <aside className="flex min-h-0 flex-col bg-chalk">
        <div className="flex flex-wrap items-center justify-between gap-x-3 border-b border-ink/20 px-4 md:px-8">
          <Toggle name={t('Nivo')} value={level} onSelect={setLevel}
            options={[['elementary', t('Osnovna')], ['high', t('Srednja')]]} />
          <Toggle name={t('Pismo')} value={script} onSelect={setScript}
            options={[['latin', 'Latinica'], ['cyrillic', 'Ћирилица']]} />
        </div>
        <Panel />
      </aside>
      <CursorTooltip />
    </div>
  )
}
