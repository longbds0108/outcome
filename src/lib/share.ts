/**
 * Keeps an embedding host (preview frame) in sync with the current route, so a shared or
 * reloaded preview opens on the same page. No-op when the app is not inside a frame.
 * Reconstructed: the original file was lost (gitignored by the `lib` rule).
 */
export function installShareSync(): void {
  if (typeof window === 'undefined' || window.parent === window) return
  const notify = () => {
    try {
      window.parent.postMessage({ type: 'outcome-route', path: location.pathname + location.search + location.hash }, '*')
    } catch {
      /* cross-origin parent refused */
    }
  }
  for (const m of ['pushState', 'replaceState'] as const) {
    const orig = history[m].bind(history)
    history[m] = ((...args: Parameters<History['pushState']>) => {
      orig(...args)
      notify()
    }) as History['pushState']
  }
  window.addEventListener('popstate', notify)
  notify()
}
