'use client'
// While the app is open and visible:
//  - clears the app badge set by a morning or sky notification;
//  - keeps the first open time of each of the last 14 days, on this device only (timing hint);
//  - tells the server, at most once an hour, that this device opened the app, so it skips a
//    reminder the person no longer needs and stops backing off (endpoint only, nothing else);
//  - notes the first saved profile as a moment to offer reminders (see PushAsk);
//  - asks the browser to keep this device's data (lib/pwa/persist.js) after the first
//    saved profile or ritual, after installing, or when opened as the installed app
//    (that last one only where the browser decides without a prompt);
//  - lets the service worker resend notification open/close counts that failed offline.
import { useEffect, useRef } from 'react'
import { useWellness } from '@/lib/wellness/store'
import { recordOpen, claimSeen, currentSubscription, updateAsk, earn } from '@/lib/push/device'
import { askPersist, persistIsSilent } from '@/lib/pwa/persist'
import { ENGAGED_EVENT } from '@/components/InstallPrompt'

async function seenPing() {
  if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return
  const sub = await currentSubscription()
  if (!sub || !claimSeen()) return
  fetch('/api/push/seen', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ endpoint: sub.endpoint }), keepalive: true }).catch(() => {})
}

export default function PushPresence() {
  const state = useWellness()
  const members = state ? state.members.length : null
  const prev = useRef(null)

  useEffect(() => {
    const visible = () => {
      if (document.visibilityState !== 'visible') return
      try { navigator.clearAppBadge?.().catch(() => {}) } catch { /* unsupported */ }
      recordOpen()
      seenPing().catch(() => {})
      if (navigator.onLine !== false) navigator.serviceWorker?.controller?.postMessage({ type: 'ZS_FLUSH_PINGS' })
    }
    visible()
    document.addEventListener('visibilitychange', visible)
    return () => document.removeEventListener('visibilitychange', visible)
  }, [])

  // Keep on-device data safe from storage clean-ups once there is something worth keeping.
  useEffect(() => {
    const keep = () => { askPersist().catch(() => {}) }
    const installed = window.matchMedia?.('(display-mode: standalone)').matches || window.navigator.standalone === true
    // Opening the installed app is not something the person did on this page: ask only where
    // the browser answers without a prompt (not Firefox, which would ask out of the blue).
    if (installed || new URLSearchParams(window.location.search).get('source') === 'pwa') {
      persistIsSilent().then((silent) => { if (silent) keep() }, () => {})
    }
    window.addEventListener(ENGAGED_EVENT, keep)
    window.addEventListener('appinstalled', keep)
    return () => {
      window.removeEventListener(ENGAGED_EVENT, keep)
      window.removeEventListener('appinstalled', keep)
    }
  }, [])

  // First profile saved on this device (0 → 1 while the app is open).
  useEffect(() => {
    if (members == null) return
    if (prev.current === 0 && members > 0) { updateAsk(earn); askPersist().catch(() => {}) }
    prev.current = members
  }, [members])

  return null
}
