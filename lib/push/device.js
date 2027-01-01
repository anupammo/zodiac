// Client-side push helpers. Everything here stays on the device (localStorage):
// the soft-ask state, the last 14 daily open times and when the app last told the
// server it was open. The pure functions at the top are unit-tested in Node.
import { workerFailed, whenWorkerFails } from '../pwa/workerState.js'

export const ASK_KEY = 'zs.push.ask'
export const OPENS_KEY = 'zs.push.opens'
export const SEEN_KEY = 'zs.push.seen'
export const HINT_KEY = 'zs.push.hint'
export const SNOOZE_MS = 14 * 24 * 3600 * 1000
export const SEEN_EVERY_MS = 3600 * 1000
const MAX_LATER = 2
const MAX_OPENS = 14
const MIN_OPENS = 5 // a suggestion needs at least this many days of opens
const HINT_GAP = 45 // minutes

export const dayOf = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
export const toMinutes = (hhmm) => { const [h, m] = String(hhmm || '').split(':').map(Number); return Number.isFinite(h) && Number.isFinite(m) ? h * 60 + m : null }
export const toHhmm = (min) => `${String(Math.floor(min / 60) % 24).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`

// ── Soft ask ────────────────────────────────────────────────────────────────
// ask = { earned, days: [day, …], later: n, until: ms, done }
export const emptyAsk = () => ({ earned: false, days: [], later: 0, until: 0, done: false })

/** Records a visit to Today on `day`; a second distinct day is a value moment. */
export function noteDay(ask, day) {
  if (ask.days.includes(day)) return ask
  const days = [...ask.days, day].slice(-3)
  return { ...ask, days, earned: ask.earned || days.length >= 2 }
}
export const earn = (ask) => (ask.earned ? ask : { ...ask, earned: true })
/** "Not now": hide for 14 days; after the second time, never again. */
export const later = (ask, now = Date.now()) => ({ ...ask, later: ask.later + 1, until: now + SNOOZE_MS, done: ask.later + 1 >= MAX_LATER })
export const finish = (ask) => ({ ...ask, done: true })
/** Whether the soft-ask card may show (the push status is checked separately). */
export const askDue = (ask, now = Date.now()) => Boolean(ask.earned && !ask.done && ask.later < MAX_LATER && now >= (ask.until || 0))

// ── Timing hint ─────────────────────────────────────────────────────────────
// opens = [{ d: 'YYYY-MM-DD', m: minutes after local midnight }], the first open of each day.
export function noteOpen(opens, now = new Date()) {
  const d = dayOf(now)
  if (opens.some((o) => o.d === d)) return opens
  return [...opens, { d, m: now.getHours() * 60 + now.getMinutes() }].slice(-MAX_OPENS)
}
export function median(nums) {
  if (!nums.length) return null
  const s = [...nums].sort((a, b) => a - b)
  const mid = s.length >> 1
  return s.length % 2 ? s[mid] : Math.round((s[mid - 1] + s[mid]) / 2)
}
/**
 * The morning time to suggest ("HH:MM"), or null: the median first open of the day
 * (rounded to 5 minutes, between 05:00 and 11:00) when it is more than 45 minutes
 * away from the current morning reminder. `dismissed` is a time the person chose to keep.
 */
export function suggestMorning(opens, morning, { dismissed = null } = {}) {
  const cur = toMinutes(morning)
  if (cur == null || (opens?.length || 0) < MIN_OPENS) return null
  const med = median(opens.map((o) => o.m))
  const at = Math.min(11 * 60, Math.max(5 * 60, Math.round(med / 5) * 5))
  if (Math.abs(at - cur) <= HINT_GAP) return null
  const hhmm = toHhmm(at)
  if (dismissed && Math.abs((toMinutes(dismissed) ?? -999) - at) <= HINT_GAP) return null
  return hhmm
}

// ── Storage (every access may throw in private modes) ────────────────────────
function read(key, fallback) {
  try { const v = JSON.parse(window.localStorage.getItem(key)); return v ?? fallback } catch { return fallback }
}
function write(key, value) {
  try { window.localStorage.setItem(key, JSON.stringify(value)) } catch { /* storage blocked */ }
}

const askListeners = new Set()
let askCache = null
export function getAsk() {
  if (typeof window === 'undefined') return null
  if (!askCache) { const v = read(ASK_KEY, null); askCache = v && typeof v === 'object' ? { ...emptyAsk(), ...v, days: Array.isArray(v.days) ? v.days : [] } : emptyAsk() }
  return askCache
}
export function updateAsk(fn) {
  const next = fn(getAsk() || emptyAsk())
  if (next === askCache) return
  askCache = next
  write(ASK_KEY, next)
  for (const l of askListeners) l()
}
export function subscribeAsk(l) { askListeners.add(l); return () => askListeners.delete(l) }

export const readOpens = () => { const v = read(OPENS_KEY, []); return Array.isArray(v) ? v.filter((o) => o && typeof o.d === 'string' && Number.isFinite(o.m)) : [] }
export function recordOpen(now = new Date()) {
  const before = readOpens()
  const after = noteOpen(before, now)
  if (after !== before) write(OPENS_KEY, after)
  return after
}
export const readHint = () => read(HINT_KEY, null)
export const writeHint = (hhmm) => write(HINT_KEY, hhmm)

/** True at most once an hour (and records the time). */
export function claimSeen(now = Date.now()) {
  const last = Number(read(SEEN_KEY, 0)) || 0
  if (now - last < SEEN_EVERY_MS && now >= last) return false
  write(SEEN_KEY, now)
  return true
}

// ── Push subscription ───────────────────────────────────────────────────────
export const VAPID_PUBLIC_KEY = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || ''

export function urlBase64ToUint8Array(base64) {
  const pad = '='.repeat((4 - (base64.length % 4)) % 4)
  const raw = atob((base64 + pad).replace(/-/g, '+').replace(/_/g, '/'))
  return Uint8Array.from([...raw].map((c) => c.charCodeAt(0)))
}

// How long pushRegistration waits for a worker that has not registered yet (first visit).
export const READY_WAIT_MS = 5000

/**
 * The service worker registration, or null where there is none: no service workers, blocked
 * (some privacy modes, Playwright's serviceWorkers: 'block'), registration failed, or nothing
 * registered within READY_WAIT_MS. getRegistration first; .ready only as a bounded wait, since
 * it never settles where service workers are blocked. The wait ends early once registration
 * has failed (lib/pwa/workerState.js).
 */
export async function pushRegistration() {
  const sw = typeof navigator === 'undefined' ? undefined : navigator.serviceWorker
  if (!sw) return null
  let reg = null
  try { reg = (await sw.getRegistration()) || null } catch { /* blocked: SecurityError */ }
  if (reg || !sw.ready || workerFailed()) return reg
  let timer
  const gaveUp = new Promise((resolve) => { timer = setTimeout(() => resolve(null), READY_WAIT_MS) })
  try { return (await Promise.race([sw.ready, gaveUp, whenWorkerFails().then(() => null)])) || null } finally { clearTimeout(timer) }
}

/**
 * This device's push subscription, or null when there is none (or no registration to hold one).
 * An error from the browser's push service itself still throws, so a caller can report it.
 */
export async function pushSubscription() {
  const reg = await pushRegistration()
  if (!reg?.pushManager) return null
  return (await reg.pushManager.getSubscription()) || null
}

/** Same as pushSubscription, but any failure reads as no subscription. */
export async function currentSubscription() {
  try { return await pushSubscription() } catch { return null }
}

/** checking | unsupported | ios | denied | off | on (same states the Reminders card shows). */
export async function pushStatus() {
  if (!VAPID_PUBLIC_KEY) return 'unsupported'
  const supported = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  const standalone = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone
  if (!supported) return ios && !standalone ? 'ios' : 'unsupported'
  if (Notification.permission === 'denied') return 'denied'
  let reg = null
  try { reg = await pushRegistration() } catch { /* reads as none */ }
  // No registration, and none can come (blocked): turning notifications on cannot work.
  if (!reg) return workerFailed() ? 'unsupported' : 'off'
  let sub = null
  try { sub = (await reg.pushManager?.getSubscription()) || null } catch { /* reads as none */ }
  return sub ? 'on' : 'off'
}

/** Asks the browser (only from a tap), then subscribes. Returns the permission and the subscription. */
export async function requestSubscription() {
  // Not worth a permission prompt when no worker could register to hold the subscription.
  // (pushRegistration does not wait once registration has failed, so the tap stays fresh.)
  if (workerFailed() && !(await pushRegistration())) throw new Error('no service worker registration')
  const permission = await Notification.requestPermission()
  if (permission !== 'granted') return { permission, sub: null }
  const reg = await pushRegistration()
  if (!reg?.pushManager) throw new Error('no service worker registration')
  const sub = (await reg.pushManager.getSubscription()) || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY) })
  return { permission, sub }
}

export function subscribeBody(sub, { list, quiet, locale }) {
  return {
    subscription: sub.toJSON(), locale,
    tz: Intl.DateTimeFormat().resolvedOptions().timeZone,
    reminders: list.filter((r) => r.on).map((r) => ({ kind: r.id, time: r.time })),
    quiet: quiet?.on ? { start: quiet.start, end: quiet.end } : null,
  }
}
export async function postSubscription(sub, opts) {
  const res = await fetch('/api/push/subscribe', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(subscribeBody(sub, opts)) })
  if (!res.ok) throw new Error(`subscribe ${res.status}`)
}
