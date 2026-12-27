// Sign reminders on the device (docs/PUSH.md "Sign reminders"): which sign this browser's
// morning notification follows, kept in localStorage so the sign pages can show "on · 7:30"
// without asking the browser. Tiny on purpose: the sign page, the horoscope page and
// MySignButton import it; the network calls are in ./signActions.js, loaded only when used.
// The subscription itself lives with the browser's push service.
// record = { slug, time: 'HH:MM', by: 'sign' | 'today', prev?: { r, q }, v: 1 }
//   by 'sign':  this panel created the subscription and Today has not saved reminders since
//               (turning it off deletes the subscription and, on a device with a Today profile,
//               puts back `prev`: Today's saved reminder list `r` and quiet hours `q` from before);
//   by 'today': the sign was added to a subscription Today made, or Today saved its reminders
//               since (turning it off only removes the sign; Today's reminders stay).
import { useSyncExternalStore } from 'react'
import { SIGN_SLUGS } from '@/lib/signSlugs'

export const SIGN_PUSH_KEY = 'zs.push.sign'
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/
const listeners = new Set()
let cacheRaw
let cacheVal = null

// Only a panel-made record keeps `prev`; its parts are Today's own shapes (an array or null, an object or null).
function clean(v) {
  const by = v.by === 'today' ? 'today' : 'sign'
  const out = { slug: v.slug, time: TIME_RE.test(v.time || '') ? v.time : null, by, v: 1 }
  if (by === 'sign' && v.prev && typeof v.prev === 'object') {
    out.prev = { r: Array.isArray(v.prev.r) ? v.prev.r : null, q: v.prev.q && typeof v.prev.q === 'object' ? v.prev.q : null }
  }
  return out
}

function parse(raw) {
  try {
    const v = JSON.parse(raw || 'null')
    if (!v || !SIGN_SLUGS.includes(v.slug)) return null
    return clean(v)
  } catch { return null }
}

export function readSignPush() {
  if (typeof window === 'undefined') return null
  let raw = null
  try { raw = window.localStorage.getItem(SIGN_PUSH_KEY) } catch { /* storage blocked */ }
  if (raw !== cacheRaw) { cacheRaw = raw; cacheVal = parse(raw) }
  return cacheVal
}

export function writeSignPush(rec) {
  try {
    if (rec && SIGN_SLUGS.includes(rec.slug)) window.localStorage.setItem(SIGN_PUSH_KEY, JSON.stringify(clean(rec)))
    else window.localStorage.removeItem(SIGN_PUSH_KEY)
  } catch { /* storage blocked */ }
  listeners.forEach((fn) => fn())
}

/** Today saved its reminder set: from now on Today owns the subscription (turning the sign off keeps it). */
export function claimForToday() {
  const rec = readSignPush()
  if (rec && rec.by !== 'today') writeSignPush({ slug: rec.slug, time: rec.time, by: 'today' })
}

export function subscribeSignPush(fn) {
  listeners.add(fn)
  const onStorage = (e) => { if (e.key === SIGN_PUSH_KEY) fn() }
  window.addEventListener('storage', onStorage)
  return () => { listeners.delete(fn); window.removeEventListener('storage', onStorage) }
}

/** The record, or null (always null on the server and in the first client render). */
export function useSignPush() {
  return useSyncExternalStore(subscribeSignPush, readSignPush, () => null)
}
