// Koraci kroz atlas: spisak je dubina 0, a svaki otvoren deo je korak dublje.
// Usklađeni su sa istorijom pregledača, pa „Nazad“ u aplikaciji i „nazad“ na telefonu rade isto.
let dubina = 0
let preskoci = false

export const trenutnaDubina = () => dubina

/** Nov korak. Vraća njegovu dubinu. */
export function korakDublje() {
  dubina++
  history.pushState({ dubina }, '', location.href)
  return dubina
}

export const korakNazad = () => history.back()

/** Vraća istoriju na spisak bez menjanja prikaza, npr. kad se promeni sistem ili počne kviz. */
export function naPocetak() {
  if (!dubina) return
  preskoci = true
  history.go(-dubina)
  dubina = 0
}

export function pratiIstoriju(vrati: (dubina: number) => boolean) {
  // Posle osvežavanja stranice koraci više ne postoje.
  history.replaceState({ dubina: 0 }, '', location.href)
  addEventListener('popstate', (e) => {
    if (preskoci) { preskoci = false; return }
    if (location.hash !== '#atlas') { dubina = 0; return }
    const d = (e.state as { dubina?: number } | null)?.dubina ?? 0
    dubina = vrati(d) ? d : 0
    if (dubina !== d) history.replaceState({ dubina: 0 }, '', location.href)
  })
}
