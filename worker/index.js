// Custom service-worker code, bundled into /sw.js by @ducanh2912/next-pwa.
// The server sends a generic reminder; this worker personalises it from the
// on-device status snapshot written by components/wellness/StatusSync.js.
/* eslint-disable no-restricted-globals */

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
  let data = {}
  try { data = event.data ? event.data.json() : {} } catch { data = { title: 'ZodiacSign', body: event.data?.text() } }
  event.waitUntil((async () => {
    const { body, actions } = await personalise(data)
    await self.registration.showNotification(data.title || 'ZodiacSign', {
      body,
      icon: '/icons/icon-192.png',
      badge: '/icons/icon-192.png',
      tag: data.tag || 'zodiacsign',
      lang: data.lang,
      actions,
      data: { url: data.url || '/today', kind: data.kind },
    })
  })())
})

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
    tag: notification.tag, silent: true, data: notification.data,
  })
}

self.addEventListener('notificationclick', (event) => {
  const n = event.notification
  n.close()
  if (event.action?.startsWith('done:')) {
    event.waitUntil(quickLog(event.action.slice(5), n))
    return
  }
  const url = new URL(n.data?.url || '/today', self.location.origin).href
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((wins) => {
      for (const w of wins) {
        if (new URL(w.url).origin === self.location.origin && 'focus' in w) return w.navigate(url).then((c) => (c || w).focus())
      }
      return self.clients.openWindow(url)
    })
  )
})
