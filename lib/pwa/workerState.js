// Whether this page's service worker registration failed (blocked by a privacy mode or the
// browser, or sw.js could not load). Set by registerWorker (lib/pwa/update.js) and read by the
// push helpers (lib/push/device.js), so they stop waiting for a worker that will never come.
// Kept apart from update.js so device.js stays importable in Node unit tests.

let failed = false
let announce
const failure = new Promise((resolve) => { announce = resolve })

export function markWorkerFailed() {
  failed = true
  announce()
}
export const workerFailed = () => failed
/** Settles (with undefined) once registration has failed; never settles otherwise. */
export const whenWorkerFails = () => failure
