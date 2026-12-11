// Custom service-worker code, bundled into /sw.js by @ducanh2912/next-pwa.
/* eslint-disable no-restricted-globals */

self.addEventListener('push', (event) => {
  let data = {}
  try { data = event.data ? event.data.json() : {} } catch { data = { title: 'ZodiacSign', body: event.data?.text() } }
  const title = data.title || 'ZodiacSign'
  event.waitUntil(
    self.registration.showNotification(title, {
      body: data.body || '',
      icon: '/icons/icon-192.png',
      badge: '/icons/icon-192.png',
      tag: data.tag || 'zodiacsign',
      renotify: false,
      lang: data.lang,
      data: { url: data.url || '/today' },
    })
  )
})

// Focus an open ZodiacSign window if there is one, otherwise open the target page.
self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const url = new URL(event.notification.data?.url || '/today', self.location.origin).href
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((wins) => {
      for (const w of wins) {
        if (new URL(w.url).origin === self.location.origin && 'focus' in w) return w.navigate(url).then((c) => (c || w).focus())
      }
      return self.clients.openWindow(url)
    })
  )
})
