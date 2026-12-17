'use client'
import { useState, useEffect } from 'react'
import { useTranslations } from 'next-intl'

// Ask only once someone has shown interest: from the second visit, or after the
// first ritual is ticked or the first profile is added. A dismissal lasts 30 days.
const VISITS = 'pwa-visits'
const DISMISSED = 'pwa-dismissed'
const WELLNESS = 'zodiacsign.wellness'
const SNOOZE_MS = 30 * 24 * 60 * 60 * 1000
export const ENGAGED_EVENT = 'zs:engaged'

function getIsStandalone() {
  if (typeof window === 'undefined') return false
  return window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true
}

function getIsIOS() {
  if (typeof window === 'undefined') return false
  const userAgent = window.navigator.userAgent.toLowerCase()
  const isAppleMobile = /iphone|ipad|ipod/.test(userAgent)
  const isTouchMac = window.navigator.platform === 'MacIntel' && window.navigator.maxTouchPoints > 1
  return isAppleMobile || isTouchMac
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

  useEffect(() => {
    if (getIsStandalone()) return undefined
    const ios = getIsIOS()
    setIsIOS(ios)
    const visits = countVisit()
    let engaged = visits >= 2 || hasEngaged()
    let canInstall = ios

    const update = () => { if (engaged && canInstall && !isSnoozed() && !getIsStandalone()) setShowBanner(true) }

    const handleBeforeInstallPrompt = (e) => {
      e.preventDefault()
      setDeferredPrompt(e)
      canInstall = true
      update()
    }
    const handleEngaged = () => { engaged = true; update() }
    const handleInstalled = () => {
      setDeferredPrompt(null)
      setShowBanner(false)
      try { localStorage.removeItem(DISMISSED) } catch { /* storage blocked */ }
    }

    update()
    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt)
    window.addEventListener(ENGAGED_EVENT, handleEngaged)
    window.addEventListener('appinstalled', handleInstalled)
    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt)
      window.removeEventListener(ENGAGED_EVENT, handleEngaged)
      window.removeEventListener('appinstalled', handleInstalled)
    }
  }, [])

  const handleInstall = async () => {
    if (!deferredPrompt) return
    deferredPrompt.prompt()
    await deferredPrompt.userChoice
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
          {isIOS
            ? t.rich('iosHint', { share: () => <i className="fas fa-arrow-up-from-bracket mx-1" role="img" aria-label={t('share')} /> })
            : t('hint')}
        </p>
      </div>
      {!isIOS && deferredPrompt && (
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
