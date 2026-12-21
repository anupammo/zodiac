import { applyUpdate } from './update'

// A deploy replaced the scripts an open tab was built with: a lazy import now asks
// for a file the server no longer has. Reload once to pick up the new build.
export const CHUNK_RE = /ChunkLoadError|Loading chunk|Loading CSS chunk|Failed to fetch dynamically imported module|error loading dynamically imported module|Importing a module script failed/
const RELOAD_FLAG = 'zs-chunk-reload'

export const isChunkError = (error) => CHUNK_RE.test(`${error?.name} ${error?.message}`)

/**
 * Reloads the page for a chunk error, at most once a minute (so a tab recovers from each later
 * deploy too, but never loops). Offline a reload can't fetch the scripts either, so it doesn't.
 * Returns true when a reload was started.
 */
export function reloadForChunkError(error) {
  if (typeof window === 'undefined' || !isChunkError(error) || navigator.onLine === false) return false
  let first = false
  try {
    const last = Number(window.sessionStorage.getItem(RELOAD_FLAG)) || 0
    first = Date.now() - last > 60_000
    if (first) window.sessionStorage.setItem(RELOAD_FLAG, String(Date.now()))
  } catch { /* storage blocked */ }
  if (!first) return false
  // A newer service worker may be waiting: let it take over first, so the reload gets the new build.
  // (Static import: a lazy one could fail the same way.)
  applyUpdate().then((applied) => { if (!applied) window.location.reload() }, () => window.location.reload())
  return true
}
