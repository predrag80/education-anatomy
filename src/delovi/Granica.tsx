import { Component, type ReactNode } from 'react'

/** Ako uređaj ne podržava 3D, tekstovi u panelu i dalje rade. */
export class Granica extends Component<{ children: ReactNode; umesto: ReactNode; naGresku?: () => void }, { greska: boolean }> {
  state = { greska: false }
  static getDerivedStateFromError() { return { greska: true } }
  componentDidCatch() { this.props.naGresku?.() }
  render() { return this.state.greska ? this.props.umesto : this.props.children }
}

/** Poslednja zaštita: umesto praznog ekrana, poruka i dugme za ponovno učitavanje. */
export function NestoNijeURedu() {
  return (
    <main className="grid h-dvh place-content-center justify-items-center gap-5 bg-tabla p-8 text-center text-kreda">
      <h1 className="natpis text-4xl">Nešto nije u redu</h1>
      <p className="text-lg">Aplikacija je naišla na grešku. Učitaj je ponovo.</p>
      <button type="button" onClick={() => location.reload()} className="min-h-12 bg-zuta px-6 text-lg font-bold text-mastilo">Učitaj ponovo</button>
    </main>
  )
}
