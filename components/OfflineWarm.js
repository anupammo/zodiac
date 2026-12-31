'use client'
import { useEffect } from 'react'
import { useLocale } from 'next-intl'
import { localePath } from '@/lib/site'
import { BUILD_TIME } from '@/lib/pwa/version'

// Once the service worker controls the page, quietly fetch the main app screens
// in the visitor's language so they open offline (the SW stores them in 'pages').
// Skipped on Data Saver and for pages already cached today. A copy from before local
// midnight (yesterday's horoscope or Panchang) or from before this build (it points
// at scripts the new version no longer has) is fetched again, at most once a day.
// Installed Chromium apps also refresh them in the background (periodicsync in worker/index.js).
const WARM_KEY = 'zs-warm-checked'
const PATHS = ['', '/today', '/horoscope', '/explore', '/kundli', '/panchang', '/signs', '/family', '/achievements']

export default function OfflineWarm() {
  const locale = useLocale()

  useEffect(() => {
    if (!('serviceWorker' in navigator) || !navigator.serviceWorker || !('caches' in window)) return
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
        const midnight = new Date(); midnight.setHours(0, 0, 0, 0)
        const built = Date.parse(BUILD_TIME) || 0
        // Check ages once a day per build; otherwise only fill in missing pages.
        const stamp = `${locale} ${midnight.toDateString()} ${BUILD_TIME}`
        let checked = false
        try { checked = localStorage.getItem(WARM_KEY) === stamp } catch { /* storage blocked */ }
        const freshAfter = checked ? 0 : Math.max(midnight.getTime(), built)
        const cached = async (url) => {
          for (const name of ['pages', 'start-url']) {
            if (!(await caches.has(name))) continue
            const res = await (await caches.open(name)).match(url, { ignoreSearch: true })
            if (!res) continue
            const at = Date.parse(res.headers.get('date') || '')
            // No Date header: keep it (we can't tell its age; the week-long expiry still applies).
            return !(at < freshAfter)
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
        if (!cancelled && navigator.onLine) { try { localStorage.setItem(WARM_KEY, stamp) } catch { /* storage blocked */ } }
      } catch { /* Cache API blocked */ }
    }
    const schedule = () => { idle = idleCall(warm, { timeout: 10000 }) }

    // Installed app on Chromium: let the browser refresh cached pages about twice a day.
    const periodic = async () => {
      if (!window.matchMedia?.('(display-mode: standalone)').matches) return
      const reg = await navigator.serviceWorker.ready
      if (!reg?.periodicSync) return
      const perm = await navigator.permissions?.query({ name: 'periodic-background-sync' }).catch(() => null)
      if (perm?.state !== 'granted') return
      await reg.periodicSync.register('daily-refresh', { minInterval: 12 * 60 * 60 * 1000 })
    }
    periodic().catch(() => {})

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
