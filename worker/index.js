// Custom service-worker code, bundled into /sw.js by @ducanh2912/next-pwa.
// The server sends a generic reminder; this worker personalises it from the
// on-device status snapshot written by components/wellness/StatusSync.js.
// Accepts both the declarative Web Push shape and the older flat one (./payload.js),
// sets the app badge for morning and sky reminders, and tells the server when a
// notification is tapped or dismissed (kind and language; on a tap also this device's push
// address, so the server can reset its not-opened count).
/* eslint-disable no-restricted-globals */
import { parsePush, parseText, pingBody } from './payload'

const CACHE = 'zs-app'
const STATUS_KEY = '/__zs/status.json'
const OPS_KEY = '/__zs/ops.json'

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

async function personalise(data) {
  const st = await readJson(STATUS_KEY)
  let body = data.body || ''
  const actions = []
  if (st) {
    const today = localDay()
    const fresh = st.date === today
    const fromYesterday = st.tomorrowDate === today
    if (fresh && st.lines?.[data.kind]) body = st.lines[data.kind]
    else if (fromYesterday && st.tomorrow?.[data.kind]) body = st.tomorrow[data.kind]
    if (fresh || fromYesterday) {
      // e.g. the evening mantra reminder gets a "Done ✓" button that ticks the ritual.
      const a = st.actions?.[data.kind]
      if (fresh && a?.task) actions.push({ action: `done:${a.task}`, title: a.title })
    }
  }
  return { body, actions }
}

self.addEventListener('push', (event) => {
  let data
  try { data = parsePush(event.data ? event.data.json() : {}, self.location.origin) } catch { data = parseText(event.data?.text()) }
  event.waitUntil((async () => {
    const { body, actions } = await personalise(data)
    // A sky day's morning notification keeps the sky line as its title; the body is the personal morning line.
    await self.registration.showNotification(data.title, {
      body,
      icon: '/icons/icon-192.png',
      badge: '/icons/icon-192.png',
      tag: data.tag,
      lang: data.lang,
      actions,
      data: { url: data.url, kind: data.kind, lang: data.lang },
    })
    if (data.badge && self.navigator.setAppBadge) await self.navigator.setAppBadge(data.badge).catch(() => {})
  })())
})

// Fire and forget: counts for the open rate, and resets this device's "not opened" count.
async function ping(path, kind, lang, withEndpoint) {
  if (!kind) return
  try {
    const sub = withEndpoint ? await self.registration.pushManager.getSubscription() : null
    await fetch(path, { method: 'POST', headers: { 'content-type': 'text/plain' }, body: pingBody(kind, { endpoint: sub?.endpoint, lang }), keepalive: true, credentials: 'same-origin' })
  } catch { /* offline: the count is lost, nothing else depends on it */ }
}

// "Done ✓" straight from the notification: queue it for the app to apply next
// time it opens, and confirm with a quiet notification.
async function quickLog(task, notification) {
  const st = await readJson(STATUS_KEY)
  if (!st?.memberId) return
  const ops = (await readJson(OPS_KEY)) || []
  ops.push({ memberId: st.memberId, task, set: true, date: localDay() })
  await writeJson(OPS_KEY, ops)
  await self.registration.showNotification(st.labels?.logged || 'Done ✓', {
    body: st.labels?.loggedBody || '',
    icon: '/icons/icon-192.png', badge: '/icons/icon-192.png',
    tag: notification.tag, silent: true, data: { ...notification.data, confirm: true },
  })
}

self.addEventListener('notificationclick', (event) => {
  const n = event.notification
  n.close()
  const opened = n.data?.confirm ? Promise.resolve() : ping('/api/push/opened', n.data?.kind, n.data?.lang, true)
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
  event.waitUntil(Promise.all([open, opened]))
})

self.addEventListener('notificationclose', (event) => {
  const d = event.notification.data
  if (d?.confirm) return
  event.waitUntil(ping('/api/push/closed', d?.kind, d?.lang, false))
})
