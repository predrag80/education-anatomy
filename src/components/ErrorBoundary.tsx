import { Component, type ReactNode } from 'react'

/** If the device does not support 3D, the texts in the panel still work. */
export class ErrorBoundary extends Component<{ children: ReactNode; fallback: ReactNode; onFail?: () => void }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  componentDidCatch() { this.props.onFail?.() }
  render() { return this.state.failed ? this.props.fallback : this.props.children }
}

/** Last line of defence: a message and a reload button instead of a blank screen. */
export function CrashScreen() {
  return (
    <main className="grid h-dvh place-content-center justify-items-center gap-5 bg-board p-8 text-center text-chalk">
      <h1 className="display text-4xl">Nešto nije u redu</h1>
      <p className="text-lg">Aplikacija je naišla na grešku. Učitaj je ponovo.</p>
      <button type="button" onClick={() => location.reload()} className="min-h-12 bg-yellow px-6 text-lg font-bold text-ink">Učitaj ponovo</button>
    </main>
  )
}
