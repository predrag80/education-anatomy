// Steps through the atlas: the list is depth 0, and each opened part is one step deeper.
// They are in sync with the browser history, so "back" in the app and "back" on the phone do the same.
let depth = 0
let skipNext = false

export const currentDepth = () => depth

/** A new step. Returns its depth. */
export function stepDeeper() {
  depth++
  history.pushState({ depth }, '', location.href)
  return depth
}

export const stepBack = () => history.back()

/** Returns the history to the list without changing the view, e.g. when the system changes or a quiz starts. */
export function resetHistory() {
  if (!depth) return
  skipNext = true
  history.go(-depth)
  depth = 0
}

export function trackHistory(restore: (depth: number) => boolean) {
  // After a page reload the steps no longer exist.
  history.replaceState({ depth: 0 }, '', location.href)
  addEventListener('popstate', (e) => {
    if (skipNext) { skipNext = false; return }
    if (location.hash !== '#atlas') { depth = 0; return }
    const d = (e.state as { depth?: number } | null)?.depth ?? 0
    depth = restore(d) ? d : 0
    if (depth !== d) history.replaceState({ depth: 0 }, '', location.href)
  })
}
