// Custom service-worker code, bundled into /sw.js by @ducanh2912/next-pwa.
// The server sends a generic reminder, or for a sign subscriber that sign's line
// (docs/PUSH.md "Sign reminders"); this worker personalises it from the on-device status
// snapshot written by components/wellness/StatusSync.js when that snapshot is current
// (then the tap opens the profile's page, `profileUrl`, instead of the sign's).
// Accepts both the declarative Web Push shape and the older flat one (./payload.js),
// sets the app badge for morning and sky reminders, and tells the server when a
// notification is tapped or dismissed (kind and language; on a tap also this device's push
// address, so the server can reset its not-opened count). Counts that fail offline are kept
// and resent later (next push, tap, app open, or Background Sync where supported).
// Updates: sw.js waits for the page's SKIP_WAITING message (Workbox adds that listener;
// see components/AppUpdate.js). Installed Chromium apps refresh cached pages via periodicsync.
/* eslint-disable no-restricted-globals */
import { parsePush, parseText, pingBody, pickBody, pickUrl } from './payload'

const CACHE = 'zs-app'
const STATUS_KEY = '/__zs/status.json'
const OPS_KEY = '/__zs/ops.json'
const PINGS_KEY = '/__zs/pings.json'
// Written by an old address's page when its data moved (lib/move/client.js markMoved): { to: origin }.
const MOVED_KEY = '/__zs/moved.json'
const PING_PATHS = ['/api/push/opened', '/api/push/closed']
const MAX_PINGS = 50
// White glyph on transparent: Android draws the status-bar badge from the alpha channel only.
const BADGE = '/icons/badge-96.png'

async function readJson(key) {
  try { const r = await (await caches.open(CACHE)).match(key); return r ? r.json() : null } catch { return null }
}
async function writeJson(key, value) {
  await (await caches.open(CACHE)).put(key, new Response(JSON.stringify(value), { headers: { 'content-type': 'application/json' } }))
}
function localDay(offset = 0) {
  const d = new Date(); d.setDate(d.getDate() + offset)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

// e.g. the evening mantra reminder gets a "Done ✓" button that ticks the ritual (payload.js pickBody).
async function personalise(data) {
  return pickBody(data, await readJson(STATUS_KEY), localDay())
}

// A new version took over: React Server Component payloads cached by the old build
// point at modules the new scripts don't have, so drop them (pages refetch them).
// Full pages stay for offline use; components/OfflineWarm.js refreshes them.
self.addEventListener('activate', (event) => {
  event.waitUntil(Promise.all(['pages-rsc', 'pages-rsc-prefetch'].map((name) => caches.delete(name).catch(() => false))))
})

self.addEventListener('push', (event) => {
  let data
  try { data = parsePush(event.data ? event.data.json() : {}, self.location.origin) } catch { data = parseText(event.data?.text()) }
  event.waitUntil((async () => {
    const picked = await personalise(data)
    const { body, actions } = picked
    // The profile line was shown: open the profile's page. Otherwise the server's link (for a sign, its day).
    // v: 'sign' / 'profile' says which line a sign subscriber's morning showed (morning-sign counters).
    const { url, v } = pickUrl(data, picked)
    // A sky day's morning notification keeps the sky line as its title; the body is the personal morning line.
    await self.registration.showNotification(data.title, {
      body,
      icon: '/icons/icon-192.png',
      badge: BADGE,
      tag: data.tag,
      lang: data.lang,
      actions,
      data: { url, kind: data.kind, lang: data.lang, v },
    })
    if (data.badge && self.navigator.setAppBadge) await self.navigator.setAppBadge(data.badge).catch(() => {})
    await flushPings()
  })())
})

// Fire and forget: counts for the open rate, and resets this device's "not opened" count.
// Offline, the exact body is kept and sent later, so the server's count still resets.
async function ping(path, kind, lang, withEndpoint, v) {
  if (!kind) return
  let body
  try {
    const sub = withEndpoint ? await self.registration.pushManager.getSubscription() : null
    body = pingBody(kind, { endpoint: sub?.endpoint, lang, v })
    await send(path, body)
  } catch {
    if (body) await queuePing(path, body).catch(() => {})
  }
}

function send(path, body) {
  return fetch(path, { method: 'POST', headers: { 'content-type': 'text/plain' }, body, keepalive: true, credentials: 'same-origin' })
}

async function queuePing(path, body) {
  const q = (await readJson(PINGS_KEY)) || []
  q.push({ id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`, path, body })
  await writeJson(PINGS_KEY, q.slice(-MAX_PINGS))
  try { await self.registration.sync?.register('zs-pings') } catch { /* no Background Sync */ }
}

let flushing = null
function flushPings() {
  flushing = flushing || (async () => {
    const q = await readJson(PINGS_KEY)
    if (!Array.isArray(q) || !q.length) return
    // Remove exactly what was sent (or is unusable), by id: the queue may have been
    // appended to and trimmed meanwhile, so positions can't be trusted. (Entries queued
    // before ids existed are matched by their content.)
    const key = (p) => p?.id || `${p?.path}\n${p?.body}`
    const done = new Set()
    for (const p of q) {
      if (!PING_PATHS.includes(p?.path) || typeof p.body !== 'string') { done.add(key(p)); continue }
      try { await send(p.path, p.body); done.add(key(p)) } catch { /* stays queued */ }
    }
    const now = (await readJson(PINGS_KEY)) || []
    await writeJson(PINGS_KEY, (Array.isArray(now) ? now : []).filter((p) => !done.has(key(p))).slice(-MAX_PINGS))
  })().catch(() => {}).finally(() => { flushing = null })
  return flushing
}

self.addEventListener('sync', (event) => {
  if (event.tag === 'zs-pings') event.waitUntil(flushPings())
})

self.addEventListener('message', (event) => {
  if (event.data?.type === 'ZS_FLUSH_PINGS') event.waitUntil(flushPings())
})

// Installed app (Chromium): refresh cached main screens that are from before local midnight,
// so offline they don't show yesterday's horoscope or Panchang as today's.
const MAIN = /^\/(?:(?:hi|bn)\/?)?(?:today|horoscope|explore|kundli|panchang|signs|family|achievements)?\/?$/
async function refreshPages() {
  if (!(await caches.has('pages'))) return
  const cache = await caches.open('pages')
  const midnight = new Date(); midnight.setHours(0, 0, 0, 0)
  for (const req of await cache.keys()) {
    const url = new URL(req.url)
    if (url.origin !== self.location.origin || !MAIN.test(url.pathname)) continue
    const old = await cache.match(req)
    const at = Date.parse(old?.headers.get('date') || '')
    if (!(at < midnight.getTime())) continue
    try {
      const res = await fetch(url.pathname, { headers: { Accept: 'text/html' }, credentials: 'same-origin' })
      if (res.ok && !res.redirected && (res.headers.get('content-type') || '').includes('text/html')) await cache.put(req, res)
    } catch { return /* offline: try next time */ }
  }
}

self.addEventListener('periodicsync', (event) => {
  if (event.tag === 'daily-refresh') event.waitUntil(refreshPages())
})

// After a move (docs/MOVE.md) this address's pages redirect and its data is no longer used, so a
// tap here would be lost: open Today on the new address with the tick in the #fragment instead
// (components/wellness/StatusSync.js applies it there). Null when this address has not moved.
async function doneUrl(task, memberId, lang) {
  const moved = await readJson(MOVED_KEY)
  let to = ''
  try { to = new URL(moved?.to).origin } catch { return null }
  if (!to || to === self.location.origin) return null
  const prefix = lang === 'hi' || lang === 'bn' ? `/${lang}` : ''
  return `${to}${prefix}/today#zs-done=${encodeURIComponent(task)}.${encodeURIComponent(memberId)}.${localDay()}`
}

// "Done ✓" straight from the notification: queue it for the app to apply next
// time it opens, and confirm with a quiet notification.
async function quickLog(task, notification) {
  const st = await readJson(STATUS_KEY)
  if (!st?.memberId) return
  const away = await doneUrl(task, st.memberId, notification.data?.lang)
  if (away) { await self.clients.openWindow(away); return }
  const ops = (await readJson(OPS_KEY)) || []
  ops.push({ memberId: st.memberId, task, set: true, date: localDay() })
  await writeJson(OPS_KEY, ops)
  await self.registration.showNotification(st.labels?.logged || 'Done ✓', {
    body: st.labels?.loggedBody || '',
    icon: '/icons/icon-192.png', badge: BADGE,
    tag: notification.tag, silent: true, data: { ...notification.data, confirm: true },
  })
}

self.addEventListener('notificationclick', (event) => {
  const n = event.notification
  n.close()
  const opened = n.data?.confirm ? Promise.resolve() : ping('/api/push/opened', n.data?.kind, n.data?.lang, true, n.data?.v)
  if (event.action?.startsWith('done:')) {
    event.waitUntil(Promise.all([quickLog(event.action.slice(5), n), opened]))
    return
  }
  const url = new URL(n.data?.url || '/today', self.location.origin)
  const href = url.origin === self.location.origin ? url.href : new URL('/today', self.location.origin).href
  // Navigation never waits for the count.
  const open = self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((wins) => {
    for (const w of wins) {
      if (new URL(w.url).origin === self.location.origin && 'focus' in w) return w.navigate(href).then((c) => (c || w).focus())
    }
    return self.clients.openWindow(href)
  })
  event.waitUntil(Promise.all([open, opened.then(flushPings)]))
})

self.addEventListener('notificationclose', (event) => {
  const d = event.notification.data
  if (d?.confirm) return
  event.waitUntil(ping('/api/push/closed', d?.kind, d?.lang, false, d?.v))
})
