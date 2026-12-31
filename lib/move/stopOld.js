'use client'
// Stops the old address's push subscription once reminders are on again here (docs/MOVE.md
// "Reminders and the old subscription"). Tiny and dependency-free: StatusSync loads it on any
// page while the move record still holds an old endpoint, so a DELETE that failed (offline,
// 429, 5xx) is tried again until it goes through, and nobody keeps getting every reminder twice.

/** The move page's record (lib/move/client.js RECORD_KEY). */
export const RECORD_KEY = 'zs.move'
/** At most one retry this often (a page load inside it does nothing). */
export const RETRY_MS = 10 * 60 * 1000

const read = () => { try { const r = JSON.parse(window.localStorage.getItem(RECORD_KEY) || 'null'); return r && typeof r === 'object' ? r : null } catch { return null } }
const write = (r) => { try { window.localStorage.setItem(RECORD_KEY, JSON.stringify(r)) } catch { /* storage blocked */ } }

/** The old endpoint still to stop, or ''. Only after reminders were turned on here. */
export function pendingOld(r = read()) {
  const e = r?.reminders === 'on' && r.pending?.push?.endpoint
  return typeof e === 'string' ? e : ''
}

/**
 * DELETE the old endpoint (never `keep`, this browser's own new one). Returns true once it is
 * stopped (or there is nothing to stop), false when it must be tried again later.
 * `force` skips the RETRY_MS wait (the move page's own first try).
 */
export async function stopOld({ force = false, keep = '', fetchImpl = fetch } = {}) {
  const r = read()
  const old = pendingOld(r)
  if (!old || old === keep) {
    if (r && old && old === keep) write({ ...r, pending: { ...r.pending, push: null }, oldStopped: true })
    return true
  }
  if (!force && Date.now() - (Number(r.stopTriedAt) || 0) < RETRY_MS) return false
  write({ ...r, stopTriedAt: Date.now() })
  let ok = false
  try {
    const res = await fetchImpl('/api/push/subscribe', { method: 'DELETE', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ endpoint: old }) })
    ok = res.ok
  } catch { /* offline: next time */ }
  const now = read() || r
  write(ok ? { ...now, pending: { ...now.pending, push: null }, oldStopped: true } : { ...now, oldStopped: false })
  return ok
}
