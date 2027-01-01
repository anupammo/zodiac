'use client'
import { useState, useEffect } from 'react'
import { useTranslations } from 'next-intl'
import { track } from '@/lib/analytics'
import { isCanonicalHost, LEGACY_ORIGIN } from '@/lib/move/host'
import { isOldAppView } from '@/lib/pwa/oldApp'

// Ask only once someone has shown interest: from the second visit, or after the
// first ritual is ticked or the first profile is added. A dismissal lasts 30 days.
const VISITS = 'pwa-visits'
const DISMISSED = 'pwa-dismissed'
const WELLNESS = 'zodiacsign.wellness'
const SNOOZE_MS = 30 * 24 * 60 * 60 * 1000
export const ENGAGED_EVENT = 'zs:engaged'
// The browser's install prompt once it has been offered (kept for components/yearly/YearCta.js,
// which shows its own "Install the app" button); null before, and after it has been used.
let offered = null
export const installOffer = () => offered
export const clearInstallOffer = () => { offered = null }

export function getIsStandalone() {
  if (typeof window === 'undefined') return false
  return window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true
}

export function getIsIOS() {
  if (typeof window === 'undefined') return false
  const userAgent = window.navigator.userAgent.toLowerCase()
  const isAppleMobile = /iphone|ipad|ipod/.test(userAgent)
  const isTouchMac = window.navigator.platform === 'MacIntel' && window.navigator.maxTouchPoints > 1
  return isAppleMobile || isTouchMac
}

/**
 * In-app browsers (Instagram, Facebook, Messenger, LINE, WhatsApp, Android WebViews)
 * cannot install web apps: there is no "Add to Home Screen" and no install prompt.
 * Returns the browser to open the page in instead, or null for a normal browser.
 */
export function inAppBrowser(ua) {
  if (!ua) return null
  const inApp = /\bFBAN\/|\bFBAV\/|\bFB_IAB\/|\bFBIOS\b|Instagram|\bLine\/|WhatsApp|Snapchat|; wv\)/i.test(ua)
  if (!inApp) return null
  return /iphone|ipad|ipod|macintosh/i.test(ua) ? 'Safari' : 'Chrome'
}

/** The Play Store app is already on this device (Chrome on Android, once it ships). */
async function hasRelatedApp() {
  try { return ((await navigator.getInstalledRelatedApps?.()) || []).length > 0 } catch { return false }
}

const read = (k) => { try { return localStorage.getItem(k) } catch { return null } }
const write = (k, v) => { try { localStorage.setItem(k, v) } catch { /* storage blocked */ } }

/** Counts this visit once per browser session and returns the total. */
function countVisit() {
  let n = Number(read(VISITS)) || 0
  try {
    if (!sessionStorage.getItem(VISITS)) {
      sessionStorage.setItem(VISITS, '1')
      n += 1
      write(VISITS, String(n))
    }
  } catch { /* storage blocked */ }
  return n
}

/** A profile or a ticked ritual already saved on this device. */
function hasEngaged() {
  try {
    const s = JSON.parse(read(WELLNESS) || 'null')
    if (!s) return false
    if (s.members?.length) return true
    return Object.values(s.logs || {}).some((days) => Object.values(days || {}).some((day) =>
      Object.entries(day || {}).some(([k, v]) => !k.startsWith('_') && v)))
  } catch { return false }
}

function isSnoozed() {
  const raw = read(DISMISSED)
  if (!raw) return false
  const at = Number(raw)
  // Older builds stored '1' (dismissed for good): start the 30 days from now.
  if (!(at > 1e12)) { write(DISMISSED, String(Date.now())); return true }
  return Date.now() - at < SNOOZE_MS
}

export default function InstallPrompt() {
  const t = useTranslations('install')
  const [deferredPrompt, setDeferredPrompt] = useState(null)
  const [showBanner, setShowBanner] = useState(false)
  const [isIOS, setIsIOS] = useState(false)
  // 'Safari' or 'Chrome' inside an in-app browser, where installing is impossible.
  const [openIn, setOpenIn] = useState(null)

  useEffect(() => {
    // An old address asks to move instead (components/move/MoveCard.js): never offer to install it.
    if (getIsStandalone() || !isCanonicalHost(window.location.host)) return undefined
    const ios = getIsIOS()
    const inApp = inAppBrowser(window.navigator.userAgent)
    setIsIOS(ios)
    setOpenIn(inApp)
    const visits = countVisit()
    let engaged = visits >= 2 || hasEngaged()
    let canInstall = ios || Boolean(inApp)
    let hasApp = false
    let checked = false
    let alive = true
    let counted = false

    const update = () => {
      if (!alive || !checked || !engaged || !canInstall || hasApp || isSnoozed() || getIsStandalone()) return
      // The old app's out-of-scope view has its own card (components/pwa/OldAppCard.js), which
      // offers this install: never both, and not this one after that card was closed either.
      if (isOldAppView(isCanonicalHost(window.location.host), LEGACY_ORIGIN)) return
      setShowBanner(true)
      if (!counted) {
        counted = true
        // Once per browser session: which kind of banner was shown.
        try {
          if (!sessionStorage.getItem('pwa-banner-counted')) {
            sessionStorage.setItem('pwa-banner-counted', '1')
            track('pwa_banner', inApp ? 'inapp' : ios ? 'ios' : 'prompt')
          }
        } catch { /* storage blocked */ }
      }
    }

    const handleBeforeInstallPrompt = (e) => {
      e.preventDefault()
      offered = e
      setDeferredPrompt(e)
      canInstall = true
      update()
    }
    const handleEngaged = () => { engaged = true; update() }
    const handleInstalled = () => {
      offered = null
      setDeferredPrompt(null)
      setShowBanner(false)
      try { localStorage.removeItem(DISMISSED) } catch { /* storage blocked */ }
    }

    // Check for the Play app first, so the banner never flashes for its users.
    hasRelatedApp().then((yes) => { hasApp = yes; checked = true; update() })
    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt)
    window.addEventListener(ENGAGED_EVENT, handleEngaged)
    window.addEventListener('appinstalled', handleInstalled)
    return () => {
      alive = false
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt)
      window.removeEventListener(ENGAGED_EVENT, handleEngaged)
      window.removeEventListener('appinstalled', handleInstalled)
    }
  }, [])

  const handleInstall = async () => {
    if (!deferredPrompt) return
    offered = null
    deferredPrompt.prompt()
    try {
      const { outcome } = await deferredPrompt.userChoice
      track('pwa_prompt', outcome === 'accepted' ? 'accepted' : 'dismissed')
    } catch { /* prompt failed */ }
    setDeferredPrompt(null)
    setShowBanner(false)
  }

  const handleDismiss = () => {
    setShowBanner(false)
    write(DISMISSED, String(Date.now()))
  }

  if (!showBanner) return null

  return (
    <aside className="pwa-banner" aria-labelledby="pwa-title">
      <img src="/favicon-96x96.png" alt="" width="40" height="40" className="pwa-icon" />
      <div className="pwa-text">
        <h2 id="pwa-title" className="h6 m-0">{t('title')}</h2>
        <p className="m-0">
          {openIn
            ? t('openInBrowser', { browser: openIn })
            : isIOS
            ? t.rich('iosHint', { share: () => <i className="fas fa-arrow-up-from-bracket mx-1" role="img" aria-label={t('share')} /> })
            : t('hint')}
        </p>
      </div>
      {!isIOS && !openIn && deferredPrompt && (
        <button type="button" onClick={handleInstall} className="btn btn-gold btn-sm px-3 flex-shrink-0">
          {t('install')}
        </button>
      )}
      <button type="button" onClick={handleDismiss} className="icon-btn pwa-close" aria-label={t('dismiss')}>
        <i className="fas fa-xmark" aria-hidden="true" />
      </button>
    </aside>
  )
}
