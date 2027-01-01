'use client'
// On every page: is this tab the old app's out-of-scope view (lib/pwa/oldApp.js)? Only then is
// the card downloaded (./OldAppCard). Everyone else pays for a few storage reads after hydration.
// Mounted once, in components/LocaleDocument.js, so the card stays up across client navigations.
import { useEffect, useState } from 'react'
import { isCanonicalHost } from '@/lib/move/host'
import { oldAppState, launchedFromApp, runsAsApp, OLD_APP_SESSION, OLD_APP_DISMISSED, NEW_APP_SEEN } from '@/lib/pwa/oldApp'

const get = (s, k) => { try { return window[s].getItem(k) } catch { return null } }
const set = (s, k, v) => { try { window[s].setItem(k, v) } catch { /* storage blocked */ } }

export default function OldAppGate() {
  const [Card, setCard] = useState(null)
  useEffect(() => {
    const canonical = isCanonicalHost(window.location.host)
    const asApp = runsAsApp((m) => window.matchMedia(`(display-mode: ${m})`).matches, window.navigator.standalone)
    // The new app runs here: remember it, so its old icon never nags on this device again.
    if (canonical && asApp) { if (get('localStorage', NEW_APP_SEEN) !== '1') set('localStorage', NEW_APP_SEEN, '1'); return }
    const { oldApp, show } = oldAppState({
      canonical,
      asApp,
      launched: launchedFromApp(window.location.search, document.referrer),
      remembered: get('sessionStorage', OLD_APP_SESSION) === '1',
      newAppSeen: get('localStorage', NEW_APP_SEEN) === '1',
      dismissedAt: Number(get('localStorage', OLD_APP_DISMISSED)) || 0,
      now: Date.now(),
    })
    if (oldApp) set('sessionStorage', OLD_APP_SESSION, '1')
    if (!show) return
    import('./OldAppCard').then((m) => setCard(() => m.default)).catch(() => {})
  }, [])
  return Card ? <Card /> : null
}
