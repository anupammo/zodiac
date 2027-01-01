'use client'
// On every page: is this tab the old app's out-of-scope view (lib/pwa/oldApp.js)? Only then is
// the card downloaded (./OldAppCard). Everyone else pays for a few storage reads after hydration.
// Mounted once, in components/LocaleDocument.js, so the card stays up across client navigations.
import { useEffect, useState } from 'react'
import { isCanonicalHost, LEGACY_ORIGIN } from '@/lib/move/host'
import { oldAppState, liveInputs, withoutMark, OLD_APP_SESSION, OLD_APP_SEEN, NEW_APP_SEEN } from '@/lib/pwa/oldApp'

const OLD_APP_PROBE = 'zs-oldapp-probe'
const set = (s, k, v) => { try { window[s].setItem(k, v); return window[s].getItem(k) === v } catch { return false } }

export default function OldAppGate() {
  const [Card, setCard] = useState(null)
  useEffect(() => {
    const input = liveInputs(isCanonicalHost(window.location.host), LEGACY_ORIGIN)
    const { oldApp, show, newApp } = oldAppState(input)
    // The new app runs here (standalone, no old-app mark): its old icon has nothing to install.
    if (newApp) { if (!input.newAppSeen) set('localStorage', NEW_APP_SEEN, '1'); return }
    if (!oldApp) return
    // Detected now (not only "recently on this device"): remember it for the tab, and for a day on
    // the device, so "Open in Chrome" still finds the steps there (Chrome shares this storage).
    // (A tab that only follows a recent old-app launch is not marked, so that day runs out.)
    const detected = Boolean(input.signal || input.remembered)
    const kept = detected
      ? set('sessionStorage', OLD_APP_SESSION, '1') && set('localStorage', OLD_APP_SEEN, String(input.now))
      : set('sessionStorage', OLD_APP_PROBE, '1') && set('localStorage', OLD_APP_PROBE, '1')
    try { window.sessionStorage.removeItem(OLD_APP_PROBE); window.localStorage.removeItem(OLD_APP_PROBE) } catch { /* blocked */ }
    // Storage blocked: a close couldn't be kept, so the card would come back on every page load.
    if (!kept) return
    // The old address's marker has done its job: keep it out of copied and shared links.
    if (input.signal === 'old') {
      try {
        const { pathname, search, hash } = window.location
        window.history.replaceState(window.history.state, '', `${pathname}${withoutMark(search)}${hash}`)
      } catch { /* leave the address as it is */ }
    }
    if (!show) return
    import('./OldAppCard').then((m) => setCard(() => m.default)).catch(() => {})
  }, [])
  return Card ? <Card /> : null
}
