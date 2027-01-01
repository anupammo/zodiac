'use client'
// Browser side of the move (docs/MOVE.md). Loaded on demand only: by the "We've moved" card on
// an old address (components/move/MoveCard.js), by the sign-in button there, and by the move
// page on the canonical address (components/move/MoveView.js).
import { readDevice, hasData, buildPayload, encodePayload, moveHash, mergeDevice, KEYS } from './data'
import { RECORD_KEY, stopOld } from './stopOld'
import { CANONICAL_ORIGIN, MOVED_COOKIE } from './host'
import { getState, actions } from '@/lib/wellness/store'
import { localePath } from '@/lib/site'
import { markOldApp, runningAsOldApp } from '@/lib/pwa/oldAppMark'

/**
 * Where the move page keeps what it moved: { at, summary, pending: { signPush, push, family },
 * reminders?: 'on', oldStopped?: boolean } (lib/move/stopOld.js reads it too).
 */
export { RECORD_KEY }

const getItem = (k) => { try { return window.localStorage.getItem(k) } catch { return null } }
const setItem = (k, v) => { try { if (v == null) window.localStorage.removeItem(k); else window.localStorage.setItem(k, v) } catch { /* storage blocked */ } }

/** Everything this address holds for the visitor (cleaned; see lib/move/data.js KEYS). */
export function readThisDevice() {
  return readDevice(getItem, { wellness: getState() })
}

async function pushState() {
  try {
    const reg = await navigator.serviceWorker?.getRegistration()
    const sub = await reg?.pushManager?.getSubscription()
    return sub ? { on: true, endpoint: sub.endpoint } : { on: false }
  } catch { return { on: false } }
}

/** Read by the old address's service worker (worker/index.js MOVED_KEY). */
export const MOVED_KEY = '/__zs/moved.json'

/**
 * Old address: from now on its pages redirect to the canonical one (middleware.js), and its
 * service worker sends "Done ✓" taps there instead of queueing them here. The data stays here.
 */
export async function markMoved() {
  const secure = window.location.protocol === 'https:' ? '; secure' : ''
  document.cookie = `${MOVED_COOKIE}=1; path=/; max-age=31536000; samesite=lax${secure}`
  try {
    const cache = await caches.open('zs-app')
    await cache.put(MOVED_KEY, new Response(JSON.stringify({ to: CANONICAL_ORIGIN, at: Date.now() }), { headers: { 'content-type': 'application/json' } }))
  } catch { /* no Cache API: taps keep being queued here */ }
}

const currentLocale = () => document.documentElement.lang || 'en'

/**
 * Old address: what the card shows, and whether there is anything to move.
 * Returns { device, any }.
 */
export function inspect() {
  const device = readThisDevice()
  return { device, any: hasData(device) }
}

/**
 * Old address: pack this phone's data into the canonical move page's #fragment and go there.
 * With nothing to move, go straight to the same page there (`path`, default: this page).
 * `signIn`: the visitor tapped "Sign in with Google" (the move page then leads with sign-in).
 */
export async function startMove({ signIn = false, path } = {}) {
  const locale = currentLocale()
  const { device, any } = inspect()
  // Sign-in tapped with nothing to move: start it on the canonical account page instead.
  // This page, with ?via=old when it is the old app (its icon's ?source=pwa, or running as that app,
  // which only the old address can see): the canonical address then shows the old-app card.
  const here = path || (signIn ? `${localePath(locale, '/account')}?signin=google` : `${window.location.pathname}${markOldApp(window.location.search, runningAsOldApp())}`)
  if (!any) {
    await markMoved()
    window.location.replace(`${CANONICAL_ORIGIN}${here}`)
    return 'redirected'
  }
  const payload = buildPayload(device, { from: window.location.host, push: await pushState() })
  const encoded = await encodePayload(payload)
  await markMoved()
  window.location.assign(`${CANONICAL_ORIGIN}${localePath(locale, '/move')}${moveHash(encoded, { signIn })}`)
  return 'moved'
}

/** Canonical address: what importMoved would do, without saving anything (the confirm step). */
export function previewMove(data) {
  return mergeDevice(readThisDevice(), data.s).summary
}

/**
 * Canonical address: merge moved data (validated `data` from decodePayload) into this
 * phone's copy and save it, once the person confirmed it. Returns the record (RECORD_KEY).
 */
export async function importMoved(data) {
  const local = readThisDevice()
  const { next, summary, pendingFamily } = mergeDevice(local, data.s)
  if (next.w) actions.adopt(next.w)
  const { setMySign } = await import('@/lib/mySign')
  if (next.mySign && next.mySign !== local.mySign) setMySign(next.mySign)
  const json = (v) => (v == null ? null : JSON.stringify(v))
  setItem(KEYS.kundli, json(next.kundli))
  setItem(KEYS.place, json(next.place))
  setItem(KEYS.opens, json(next.opens))
  setItem(KEYS.hint, json(next.hint))
  if (next.first) setItem(KEYS.first, next.first)
  if (next.ask) { const { updateAsk } = await import('@/lib/push/device'); updateAsk(() => next.ask) }
  if (next.analyticsOff) { const { setAnalytics } = await import('@/lib/analytics'); setAnalytics(false) }
  const record = { at: Date.now(), summary, pending: { signPush: next.signPush || null, push: data.push || null, family: pendingFamily } }
  setItem(RECORD_KEY, JSON.stringify(record))
  return record
}

export function readRecord() {
  try { const r = JSON.parse(getItem(RECORD_KEY) || 'null'); return r && typeof r === 'object' && r.summary ? r : null } catch { return null }
}
export function updateRecord(patch) {
  const r = readRecord()
  if (r) setItem(RECORD_KEY, JSON.stringify({ ...r, ...patch }))
}

/**
 * Canonical address: subscribe this browser again with the moved reminder times, quiet hours
 * and sign (push permission belongs to each address). Only once that subscription is saved,
 * the old address's subscription is deleted through the same DELETE /api/push/subscribe the
 * Reminders card uses, so nobody is left without reminders and nobody gets them twice.
 * Returns 'on' | 'denied' | 'dismissed' | 'unsupported'; throws on a network error.
 */
export async function restoreReminders(locale) {
  const record = readRecord()
  const pending = record?.pending || {}
  const device = await import('@/lib/push/device')
  const status = await device.pushStatus()
  if (status === 'unsupported' || status === 'ios') return 'unsupported'
  if (status === 'denied') return 'denied'
  const { permission, sub } = await device.requestSubscription()
  if (!sub) return permission === 'denied' ? 'denied' : 'dismissed'
  const { withDefaults, DEFAULT_QUIET } = await import('@/lib/wellness/ics')
  const s = getState()
  const sp = pending.signPush
  const today = s.members.length > 0
  // Same set the sign panel or Today would have saved (components/kit/SignReminderPanel.js reminderSet).
  let list = withDefaults(s.reminders)
  if (sp?.by === 'sign') {
    list = today
      ? list.map((r) => (r.id === 'morning' ? { ...r, on: true, time: sp.time || r.time } : r))
      : [{ id: 'morning', time: sp.time || '07:30', on: true }, { id: 'sky', time: '08:15', on: true }]
  }
  const quiet = { ...DEFAULT_QUIET, ...(s.notify?.quiet || {}) }
  const body = { ...device.subscribeBody(sub, { list, quiet, locale }), ...(sp ? { sign: sp.slug } : {}) }
  const res = await fetch('/api/push/subscribe', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })
  if (!res.ok) throw new Error(`subscribe ${res.status}`)
  if (today) { actions.setReminders(list); actions.setNotify({ quiet }) }
  if (sp) {
    const { writeSignPush } = await import('@/lib/push/signRecord')
    writeSignPush({ slug: sp.slug, time: list.find((r) => r.id === 'morning')?.time || sp.time, by: sp.by })
  }
  device.updateAsk(device.finish)
  // The new subscription is saved: now stop the old address's one (never the same endpoint).
  // If that fails, the record keeps the endpoint and lib/move/stopOld.js tries again later.
  updateRecord({ pending: { ...pending, signPush: null }, reminders: 'on' })
  await stopOld({ force: true, keep: sub.endpoint })
  return 'on'
}
