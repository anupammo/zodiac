'use client'
import { useEffect } from 'react'
import { useLocale } from 'next-intl'
import { localePath } from '@/lib/site'

// Once the service worker controls the page, quietly fetch the main app screens
// in the visitor's language so they open offline (the SW stores them in 'pages').
// Skipped on Data Saver and for pages already cached.
const PATHS = ['', '/today', '/horoscope', '/explore', '/kundli', '/panchang', '/signs', '/family', '/achievements']

export default function OfflineWarm() {
  const locale = useLocale()

  useEffect(() => {
    if (!('serviceWorker' in navigator) || !('caches' in window)) return
    if (navigator.connection?.saveData) return
    let cancelled = false
    let idle = null
    const idleCall = window.requestIdleCallback || ((cb) => setTimeout(cb, 2000))
    const cancelIdle = window.cancelIdleCallback || clearTimeout

    // next-pwa stores pages opened through in-app links straight into 'pages',
    // without the route rules; account screens must never be kept.
    const dropAccount = async () => {
      if (!(await caches.has('pages'))) return
      const cache = await caches.open('pages')
      for (const req of await cache.keys()) {
        if (/^\/(?:(?:hi|bn)\/)?account(?:\/|$)/.test(new URL(req.url).pathname)) await cache.delete(req)
      }
    }

    const warm = async () => {
      dropAccount().catch(() => {})
      if (cancelled || !navigator.onLine || !navigator.serviceWorker.controller) return
      try {
        const cached = async (url) => {
          for (const name of ['pages', 'start-url']) {
            if ((await caches.has(name)) && (await (await caches.open(name)).match(url, { ignoreSearch: true }))) return true
          }
          return false
        }
        for (const p of PATHS) {
          if (cancelled || !navigator.onLine) return
          const url = localePath(locale, p)
          if (url === window.location.pathname) continue
          if (await cached(url)) continue
          // One at a time, low priority, so it never competes with what the visitor is doing.
          await fetch(url, { headers: { Accept: 'text/html' }, credentials: 'same-origin', priority: 'low' }).catch(() => {})
        }
      } catch { /* Cache API blocked */ }
    }
    const schedule = () => { idle = idleCall(warm, { timeout: 10000 }) }

    if (navigator.serviceWorker.controller) schedule()
    else navigator.serviceWorker.addEventListener('controllerchange', schedule, { once: true })

    return () => {
      cancelled = true
      if (idle != null) cancelIdle(idle)
      navigator.serviceWorker.removeEventListener('controllerchange', schedule)
    }
  }, [locale])

  return null
}
