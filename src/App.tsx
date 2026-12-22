import { lazy, Suspense, useEffect } from 'react'
import { useStanje } from './stanje'
import { usePismo } from './pismo'
import { Granica } from './delovi/Granica'
import { Naslovna } from './delovi/Naslovna'
import { Nastavnik, NazivUzKursor } from './delovi/Nastavnik'
import { Panel } from './delovi/Panel'
import { Potpis } from './delovi/Potpis'
import { TeloRadi } from './delovi/TeloRadi'
import { Segment } from './delovi/Segment'
import { Prekidac } from './delovi/Prekidac'

const Scena = lazy(() => import('./delovi/Scena'))

export default function App() {
  const naslovna = useStanje((s) => s.naslovna)
  const pismo = useStanje((s) => s.pismo)
  const t = usePismo()
  useEffect(() => {
    document.documentElement.lang = pismo === 'cirilica' ? 'sr-Cyrl' : 'sr-Latn'
    document.title = t('Telopis: 3D atlas ljudskog tela')
  })
  return naslovna ? <Naslovna /> : <Atlas />
}

function Atlas() {
  const t = usePismo()
  const uKvizu = useStanje((s) => s.kviz !== null)
  const { sistem, nivo, pismo, pol, sklonjeni, postaviSistem, postaviNivo, postaviPismo, postaviPol, ceoModel, vratiSve, naNaslovnu } = useStanje()

  return (
    <div className="grid h-dvh grid-rows-[48dvh_minmax(0,1fr)] md:grid-cols-[minmax(0,1fr)_25rem] md:grid-rows-1 lg:grid-cols-[minmax(0,1fr)_28rem]">
      <main className="relative flex min-h-0 flex-col overflow-hidden bg-tabla text-kreda">
        <div className="relative order-2 min-h-0 flex-1 md:absolute md:inset-0">
          <Granica umesto={
            <div className="grid h-full place-content-center justify-items-center gap-4 p-8 text-center text-xl">
              <p>{t('3D model ne može da se prikaže. Sve opise možeš da pročitaš u spisku.')}</p>
              <button type="button" onClick={() => location.reload()} className="min-h-11 bg-kreda px-4 text-lg font-semibold text-mastilo hover:bg-white">{t('Pokušaj ponovo')}</button>
            </div>}>
            <Suspense fallback={<p className="grid h-full place-items-center text-lg">{t('Učitavam model…')}</p>}><Scena /></Suspense>
          </Granica>
        </div>
        <header className="z-10 order-1 flex items-center justify-between gap-4 px-4 pt-1 md:pointer-events-none md:absolute md:inset-x-0 md:top-0 md:items-start md:px-8 md:pt-6">
          <h1 className="natpis text-2xl md:text-5xl">
            <button type="button" onClick={naNaslovnu} aria-label={t('Telopis, nazad na naslovnu')} className="pointer-events-auto">{t('Telopis')}</button>
          </h1>
          <div className="pointer-events-auto md:w-64">
            <Segment siroko naziv={t('Sistem')} vrednost={sistem} promeni={postaviSistem}
              opcije={[['skelet', t('Skelet')], ['misici', t('Mišići')], ['organi', t('Organi')]]} />
          </div>
        </header>
        {sistem === 'organi' && !uKvizu && <TeloRadi />}
        <div className="absolute bottom-3 left-4 z-10 flex flex-col items-start gap-2 md:top-24 md:bottom-auto md:left-8 md:flex-col-reverse">
          {sklonjeni.length > 0 && (
            <button type="button" onClick={vratiSve} className="min-h-11 bg-kreda px-4 font-semibold text-mastilo hover:bg-white">
              {t(`Vrati sklonjeno (${sklonjeni.length})`)}
            </button>
          )}
          <button type="button" onClick={ceoModel} className="min-h-11 border-2 border-kreda/60 bg-tabla px-4 hover:border-kreda">
            {t('Ceo model')}
          </button>
        </div>
        {sistem === 'organi' && (
          <div className="absolute right-4 bottom-3 z-10 md:right-8 md:bottom-20">
            <Segment naziv={t('Polni organi')} vrednost={pol} promeni={postaviPol}
              opcije={[['m', t('Muški')], ['z', t('Ženski')]]} />
          </div>
        )}
        <Nastavnik mesto="scena" />
        <Potpis className="absolute right-8 bottom-6 z-10 hidden max-w-80 text-right text-kreda/80 hover:text-kreda md:block" />
      </main>
      <aside className="flex min-h-0 flex-col bg-kreda">
        <div className="flex flex-wrap items-center justify-between gap-x-3 border-b border-mastilo/20 px-4 md:px-8">
          <Prekidac naziv={t('Nivo')} vrednost={nivo} promeni={postaviNivo}
            opcije={[['osnovna', t('Osnovna')], ['srednja', t('Srednja')]]} />
          <Prekidac naziv={t('Pismo')} vrednost={pismo} promeni={postaviPismo}
            opcije={[['latinica', 'Latinica'], ['cirilica', 'Ћирилица']]} />
        </div>
        <Panel />
      </aside>
      <NazivUzKursor />
    </div>
  )
}
