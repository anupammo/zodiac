'use client'
// "New version ready — Update / Later". See lib/pwa/update.js for the flow.
//  - The page already is the server's current build (it was loaded after the deploy):
//    the new worker takes over quietly, no reload, nothing shown.
//  - A new worker found while an older page is in use: ask (polite toast above the tab bar).
//  - A worker already waiting when an older page loads (e.g. from the offline copy): apply
//    now, before the person starts using the page.
//  - Page in the background for 30 s with nothing typed: apply quietly.
//  - Another window applied it: offer a reload (or reload quietly if this one is hidden).
// Also checks sw.js for a new version when the app comes back to the foreground (at most
// every 30 min) and hourly while it stays open. Nothing happens offline.
import { useEffect, useRef, useState } from 'react'
import { useTranslations } from 'next-intl'
import { usePathname } from 'next/navigation'
import { registerWorker, waitingWorker, applyUpdate, checkForUpdate, reloadOnce, reloadPage, applyingMode, settle, takeUpdatedFlag, pageIsCurrent } from '@/lib/pwa/update'
import { hasTouched, hasTyped, clearTyped } from '@/lib/pwa/activity'

const CHECK_GAP_MS = 30 * 60 * 1000
const HOURLY_MS = 60 * 60 * 1000
const HIDDEN_APPLY_MS = 30 * 1000
const BOOT_WINDOW_MS = 15 * 1000

export default function AppUpdate() {
  const t = useTranslations('update')
  const [mode, setMode] = useState(null) // null | 'ready' | 'other' | 'applied'
  const [online, setOnline] = useState(true)
  const dismissed = useRef(false)
  const lastCheck = useRef(Date.now())
  const toastRef = useRef(null)
  const pathname = usePathname()

  // A new screen: whatever was typed on the previous one is gone, so it no longer blocks reloads.
  const firstPath = useRef(true)
  useEffect(() => {
    if (firstPath.current) { firstPath.current = false; return }
    clearTyped()
  }, [pathname])

  useEffect(() => {
    if (!('serviceWorker' in navigator) || !navigator.serviceWorker) return undefined
    registerWorker()
    let cancelled = false
    let reg = null
    let hiddenTimer = null
    let hourly = null
    // The worker controlling this page, followed as it changes. A page opened on the first visit
    // is not controlled yet: the first worker taking it over is the install, not an update, but
    // every later change is (e.g. another window applied a new version).
    let controller = navigator.serviceWorker.controller

    if (takeUpdatedFlag()) {
      setMode('applied')
      setTimeout(() => { if (!cancelled) setMode((m) => (m === 'applied' ? null : m)) }, 5000)
    }

    const ask = () => {
      if (cancelled || dismissed.current || !waitingWorker(reg)) return
      setMode('ready')
    }
    // A worker is waiting: decide between a quiet switch, applying now, or asking.
    const onWaiting = async (atBoot) => {
      if (cancelled || !waitingWorker(reg)) return
      if (navigator.onLine !== false && (await pageIsCurrent())) {
        if (!cancelled) applyUpdate(reg, { reload: false })
        return
      }
      const fresh = atBoot && performance.now() < BOOT_WINDOW_MS && !hasTouched() && !hasTyped()
      if (fresh && navigator.onLine !== false) applyUpdate(reg)
      else ask()
    }
    const watchInstalling = (w) => {
      if (!w) return
      w.addEventListener('statechange', () => { if (w.state === 'installed') onWaiting(false) })
    }
    const onUpdateFound = () => watchInstalling(reg?.installing)

    const onControllerChange = () => {
      const before = controller
      controller = navigator.serviceWorker.controller
      const how = applyingMode()
      if (how === 'reload') { reloadOnce(); return }
      if (how === 'quiet') { settle(); setMode((m) => (m === 'ready' ? null : m)); return }
      if (!before) return
      // Another window (or the browser) switched this page to the new version. Nothing waits
      // any more, so 'other' replaces a 'ready' prompt (or a 'Later' dismissal).
      if (document.visibilityState === 'hidden' && !hasTyped()) reloadOnce()
      else setMode('other')
    }

    const onVisibility = () => {
      if (document.visibilityState === 'hidden') {
        if (hasTyped() || !navigator.onLine) return
        clearTimeout(hiddenTimer)
        hiddenTimer = setTimeout(() => {
          if (document.visibilityState === 'hidden' && !hasTyped() && navigator.onLine && waitingWorker(reg)) applyUpdate(reg)
        }, HIDDEN_APPLY_MS)
        return
      }
      clearTimeout(hiddenTimer)
      if (Date.now() - lastCheck.current >= CHECK_GAP_MS) { lastCheck.current = Date.now(); checkForUpdate(reg) }
    }

    // Updating needs the network (the new pages and scripts), so the prompt waits offline.
    const onNet = () => setOnline(navigator.onLine !== false)
    onNet()
    window.addEventListener('online', onNet)
    window.addEventListener('offline', onNet)
    navigator.serviceWorker.addEventListener('controllerchange', onControllerChange)
    document.addEventListener('visibilitychange', onVisibility)
    hourly = setInterval(() => {
      if (document.visibilityState !== 'visible') return
      lastCheck.current = Date.now()
      checkForUpdate(reg)
    }, HOURLY_MS)

    // ready: also on a first visit, where the worker registers after this mounts.
    navigator.serviceWorker.ready.then((r) => {
      if (cancelled || !r) return
      reg = r
      r.addEventListener('updatefound', onUpdateFound)
      watchInstalling(r.installing)
      if (waitingWorker(r)) onWaiting(true)
    })

    return () => {
      cancelled = true
      clearTimeout(hiddenTimer)
      clearInterval(hourly)
      window.removeEventListener('online', onNet)
      window.removeEventListener('offline', onNet)
      navigator.serviceWorker.removeEventListener('controllerchange', onControllerChange)
      document.removeEventListener('visibilitychange', onVisibility)
      reg?.removeEventListener('updatefound', onUpdateFound)
    }
  }, [])

  // Hide the install banner while this shows, so the two never overlap.
  const shown = mode === 'ready' && !online ? null : mode
  // The offline pill sits just above the toast (globals.css reads --app-toast-h).
  useEffect(() => {
    const d = document.documentElement
    d.classList.toggle('has-app-toast', Boolean(shown))
    const el = toastRef.current
    let ro = null
    if (shown && el && typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(() => d.style.setProperty('--app-toast-h', `${Math.ceil(el.getBoundingClientRect().height)}px`))
      ro.observe(el)
    }
    return () => {
      ro?.disconnect()
      d.classList.remove('has-app-toast')
      d.style.removeProperty('--app-toast-h')
    }
  }, [shown])

  const update = async () => {
    if (!(await applyUpdate())) reloadOnce()
  }
  const later = () => { dismissed.current = true; setMode(null) }

  return (
    <div className="app-toast-region" role="status" aria-live="polite">
      {shown && (
        <div className="app-toast" ref={toastRef}>
          <i className={`fas ${mode === 'applied' ? 'fa-circle-check' : 'fa-arrows-rotate'} app-toast-icon`} aria-hidden="true" />
          <p className="app-toast-text">{t(mode === 'ready' ? 'ready' : mode === 'other' ? 'otherTab' : 'applied')}</p>
          {mode === 'ready' && (
            <div className="app-toast-actions">
              <button type="button" className="btn btn-link app-toast-later" onClick={later}>{t('later')}</button>
              <button type="button" className="btn btn-gold btn-sm app-toast-action" onClick={update}>{t('action')}</button>
            </div>
          )}
          {mode === 'other' && (
            <div className="app-toast-actions">
              <button type="button" className="btn btn-gold btn-sm app-toast-action" onClick={() => reloadOnce() || reloadPage()}>{t('reload')}</button>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
