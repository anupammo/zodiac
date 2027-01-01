// Service-worker update flow (see components/AppUpdate.js for the prompt).
//
// sw.js is built with skipWaiting: false, so a new version installs in the
// background and then WAITS. It takes over only when this page asks
// ({ type: 'SKIP_WAITING' }, handled by Workbox): when the person taps Update,
// when the app is in the background with nothing typed, at the next full page
// load, or to recover from a missing script. The page then reloads exactly once.
// If the open page already is the build the server has (/api/version), the new
// worker takes over quietly, without a reload: everything this page needs is in
// the new worker's cache.
import { APP_VERSION, BUILD_TIME } from './version'
import { markWorkerFailed } from './workerState'

const UPDATED_FLAG = 'zs-sw-updated'
const RELOAD_STAMP = 'zs-sw-reload'
// Read by middleware.js. Must match KEEP_LOCALE_COOKIE there.
const KEEP_LOCALE = 'zs-keep-locale'
const PREFIXED = /^\/(?:hi|bn)(?:\/|$)/

let applying = null // null | 'reload' | 'quiet'
let reloading = false

export const swSupported = () => typeof window !== 'undefined' && 'serviceWorker' in navigator && Boolean(navigator.serviceWorker)

let registered = false
/**
 * Registers sw.js through next-pwa's Workbox instance (next.config.js sets register: false).
 * Same as next-pwa's own call (Workbox waits for the load event), but a blocked or failed
 * registration is ignored instead of surfacing as an uncaught error (and recorded in
 * workerState, so the push helpers do not wait for it).
 */
export function registerWorker() {
  if (registered || !swSupported() || !window.workbox?.register) return
  registered = true
  try { Promise.resolve(window.workbox.register()).then((reg) => { if (!reg) markWorkerFailed() }, markWorkerFailed) } catch { markWorkerFailed() }
}

export async function getRegistration() {
  if (!swSupported()) return null
  try { return (await navigator.serviceWorker.getRegistration()) || null } catch { return null }
}

/** A newer worker that is installed and waiting, while an older one controls this page. */
export function waitingWorker(reg) {
  return reg?.waiting && navigator.serviceWorker?.controller ? reg.waiting : null
}

/**
 * Reloads this page in its own language. An English page has no prefix (/today), so the
 * middleware would follow the language cookie, which another window may have set to Hindi
 * or Bengali: a short-lived flag asks it to keep English for this one reload.
 */
export function reloadPage() {
  try {
    if (!PREFIXED.test(window.location.pathname)) document.cookie = `${KEEP_LOCALE}=1;path=/;max-age=20;samesite=lax`
  } catch { /* cookies blocked: the cookie language applies, as before */ }
  window.location.reload()
}

/** Reloads once; a second request within 10 s (a loop) is ignored. */
export function reloadOnce() {
  if (reloading) return false
  try {
    const last = Number(window.sessionStorage.getItem(RELOAD_STAMP)) || 0
    if (Date.now() - last < 10_000) return false
    window.sessionStorage.setItem(RELOAD_STAMP, String(Date.now()))
    window.sessionStorage.setItem(UPDATED_FLAG, '1')
  } catch { /* storage blocked: the module flag still prevents a loop in this page */ }
  reloading = true
  reloadPage()
  return true
}

/** True when this page load follows an update this page applied (read once). */
export function takeUpdatedFlag() {
  try {
    const v = window.sessionStorage.getItem(UPDATED_FLAG)
    window.sessionStorage.removeItem(UPDATED_FLAG)
    return v === '1'
  } catch { return false }
}

/** How this page asked the waiting worker to take over: 'reload', 'quiet' or null (it didn't). */
export const applyingMode = () => applying
export const settle = () => { applying = null }

/**
 * Asks the waiting worker to take over. With reload (the default) the page reloads on
 * 'controllerchange' (AppUpdate listens). Resolves true if a waiting worker was told to activate.
 */
export async function applyUpdate(reg, { reload = true } = {}) {
  const r = reg || (await getRegistration())
  const w = waitingWorker(r)
  if (!w) return false
  applying = reload ? 'reload' : 'quiet'
  w.postMessage({ type: 'SKIP_WAITING' })
  // If controllerchange never comes (rare browser bugs), reload anyway.
  if (reload) setTimeout(() => { if (applying === 'reload') reloadOnce() }, 4000)
  return true
}

/** True when the server's current build is the one this page was loaded from. */
export async function pageIsCurrent() {
  if (!BUILD_TIME) return false
  try {
    const res = await fetch('/api/version', { cache: 'no-store', credentials: 'omit' })
    if (!res.ok) return false
    const v = await res.json()
    return v?.version === APP_VERSION && v?.built === BUILD_TIME
  } catch { return false }
}

/** Asks the browser to check sw.js for a new version now. */
export async function checkForUpdate(reg) {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return
  const r = reg || (await getRegistration())
  try { await r?.update() } catch { /* offline or server error: try again later */ }
}
