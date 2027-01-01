'use client'
// "Get the new app for the full-screen experience": shown by ./OldAppGate.js when the app
// installed from the old address opens this one (docs/MOVE.md "The old app on the canonical
// address"). A compact fixed bar above the tab bar, drawn after hydration, so it never moves the
// page; its steps unfold on request. It steps aside (hidden) while it would cover the home date
// form, the page's main action on the old app's start page, and comes back once that scrolls by.
// One tap installs when the browser offers it; otherwise the steps for this device.
import { useCallback, useEffect, useRef, useState } from 'react'
import { usePathname } from 'next/navigation'
import { useLocale, useTranslations } from 'next-intl'
import { track } from '@/lib/analytics'
import { CANONICAL_HOST, LEGACY_ORIGIN, MOVE_ACTIVE } from '@/lib/move/host'
import { RECORD_KEY } from '@/lib/move/stopOld'
import { localePath } from '@/lib/site'
import { OLD_APP_COUNTED, OLD_APP_DISMISSED, NEW_APP_SEEN } from '@/lib/pwa/oldApp'
import { platformOf } from '@/lib/pwa/oldAppMark'
import { installOffer, clearInstallOffer, getIsIOS } from '@/components/InstallPrompt'
import { useAnnounce } from '@/components/LiveRegion'

const get = (s, k) => { try { return window[s].getItem(k) } catch { return null } }
const set = (s, k, v) => { try { window[s].setItem(k, v) } catch { /* storage blocked */ } }
// Data already brought over with the move page (lib/move/client.js writes this record).
const hasMoved = () => { try { return Boolean(JSON.parse(get('localStorage', RECORD_KEY) || 'null')?.summary) } catch { return false } }
// What the card must never cover: the home (and yearly) date form and its system toggle.
const KEEP_CLEAR = '.hf-bar, .hf-toggle, [data-oa-clear]'

// The browser's menu button (⋮), drawn, so it reads the same in every script; named for screen readers.
const Menu = ({ label }) => (
  <svg className="oa-menu" viewBox="0 0 4 16" width="6" height="16" role="img" aria-label={label} focusable="false">
    <circle cx="2" cy="2" r="1.6" /><circle cx="2" cy="8" r="1.6" /><circle cx="2" cy="14" r="1.6" />
  </svg>
)

export default function OldAppCard() {
  const t = useTranslations('oldApp')
  const install = useTranslations('install')
  const locale = useLocale()
  const pathname = usePathname()
  const announce = useAnnounce()
  const ref = useRef(null)
  const toggleRef = useRef(null)
  const doneRef = useRef(null)
  const [open, setOpen] = useState(true)
  // The steps fold away, so the card stays small over the page until asked.
  const [howOpen, setHowOpen] = useState(false)
  const [prompt, setPrompt] = useState(() => installOffer())
  const [asking, setAsking] = useState(false)
  const [installed, setInstalled] = useState(false)
  const [platform, setPlatform] = useState('android')
  const [moved, setMoved] = useState(false)
  // Out of the way (hidden) while it would cover the date form; null until measured.
  const [away, setAway] = useState(null)

  useEffect(() => {
    setPlatform(platformOf(window.navigator.userAgent, getIsIOS()))
    setMoved(hasMoved())
    // components/InstallPrompt.js keeps the browser's prompt too (installOffer); this one
    // covers a prompt that arrives after the card is up.
    const onPrompt = (e) => { e.preventDefault(); setPrompt(e) }
    const onInstalled = () => { setInstalled(true); setPrompt(null); set('localStorage', NEW_APP_SEEN, '1') }
    window.addEventListener('beforeinstallprompt', onPrompt)
    window.addEventListener('appinstalled', onInstalled)
    return () => { window.removeEventListener('beforeinstallprompt', onPrompt); window.removeEventListener('appinstalled', onInstalled) }
  }, [])

  // Step aside while the card would cover the date form (not once the visitor opened it or is in it).
  const measure = useCallback(() => {
    const el = ref.current
    if (!el) return
    if (howOpen || installed || el.contains(document.activeElement)) { setAway(false); return }
    const c = el.getBoundingClientRect()
    const clash = [...document.querySelectorAll(KEEP_CLEAR)].some((n) => {
      const r = n.getBoundingClientRect()
      return r.width > 0 && r.height > 0 && r.bottom > c.top && r.top < c.bottom && r.right > c.left && r.left < c.right
    })
    setAway(clash)
  }, [howOpen, installed])
  useEffect(() => {
    let raf = 0
    const later = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(measure) }
    later()
    // A client navigation draws the next page a moment later.
    const again = setTimeout(later, 400)
    window.addEventListener('scroll', later, { passive: true })
    window.addEventListener('resize', later)
    const ro = typeof ResizeObserver !== 'undefined' && ref.current ? new ResizeObserver(later) : null
    if (ro) ro.observe(ref.current)
    return () => { cancelAnimationFrame(raf); clearTimeout(again); window.removeEventListener('scroll', later); window.removeEventListener('resize', later); ro?.disconnect() }
  }, [measure, pathname, open])

  const visible = open && away === false
  // While it is up: the page keeps room for it at the bottom (even while it steps aside, so the
  // page doesn't grow under the reader when it comes back), and while it shows, the offline pill
  // sits above it. --oa-card-h is its height.
  useEffect(() => {
    const d = document.documentElement
    const el = ref.current
    if (!open || !el) return undefined
    d.classList.add('has-oa-card')
    const size = () => d.style.setProperty('--oa-card-h', `${Math.ceil(el.getBoundingClientRect().height)}px`)
    size()
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(size) : null
    ro?.observe(el)
    return () => { ro?.disconnect(); d.classList.remove('has-oa-card'); d.style.removeProperty('--oa-card-h') }
  }, [open])
  useEffect(() => {
    document.documentElement.classList.toggle('oa-card-shown', visible)
    return () => document.documentElement.classList.remove('oa-card-shown')
  }, [visible])

  // Counted, and told to screen readers once, when it first shows in this tab.
  useEffect(() => {
    if (!visible || get('sessionStorage', OLD_APP_COUNTED) === '1') return
    set('sessionStorage', OLD_APP_COUNTED, '1')
    track('old_app', 'shown')
    announce(t('title'))
  }, [visible]) // eslint-disable-line react-hooks/exhaustive-deps

  const installNow = async () => {
    if (!prompt || asking) return
    const p = prompt
    clearInstallOffer()
    // The button stays (disabled) while the browser asks, so focus isn't lost.
    setAsking(true)
    track('old_app', 'install')
    let accepted = false
    try {
      p.prompt()
      const { outcome } = await p.userChoice
      accepted = outcome === 'accepted'
      track('pwa_prompt', accepted ? 'accepted' : 'dismissed')
    } catch { /* prompt failed: the steps show instead */ }
    setPrompt(null)
    setAsking(false)
    if (accepted) {
      setInstalled(true)
      announce(t('installed'))
      requestAnimationFrame(() => doneRef.current?.focus({ preventScroll: true }))
    } else {
      requestAnimationFrame(() => toggleRef.current?.focus({ preventScroll: true }))
    }
  }

  const dismiss = () => {
    set('localStorage', OLD_APP_DISMISSED, String(Date.now()))
    track('old_app', 'dismiss')
    setOpen(false)
    // The card is gone: keep keyboard and screen-reader users on the page, not on <body>.
    document.getElementById('main')?.focus({ preventScroll: true })
  }

  if (!open) return null

  // Local and preview builds have no other address: name the one this page is on.
  const host = MOVE_ACTIVE ? CANONICAL_HOST : window.location.host
  const menu = () => <Menu label={t('menu')} />
  const steps = {
    ios: [t('iosOpen', { host }), install.rich('iosHint', { share: () => <i className="fas fa-arrow-up-from-bracket mx-1" role="img" aria-label={install('share')} /> }), t('iosRemove')],
    android: [t.rich('openChrome', { host, menu }), t.rich('installMenu', { menu }), t('removeOld')],
    desktop: [t('desktopOpen', { host }), t.rich('desktopInstall', { menu }), t.rich('desktopRemove', { menu })],
  }[platform]
  // Before the removal step: an iOS home-screen app keeps its own storage, which no tab can reach.
  const bring = !moved && platform !== 'ios' && `${LEGACY_ORIGIN}${localePath(locale, '/')}?move=1`
  const data = moved ? (
    <p className="oa-small oa-line"><i className="fas fa-circle-check text-gold me-1" aria-hidden="true" />{t('moved')}</p>
  ) : bring ? (
    <p className="oa-small oa-line"><a href={bring} className="oa-bring" onClick={() => track('old_app', 'bring')}>{t('bring')}<span aria-hidden="true">&nbsp;→</span></a></p>
  ) : null

  return (
    <aside ref={ref} className={`oa-card${away !== false ? ' is-away' : ''}`} aria-labelledby="oa-title">
      <div className="oa-head">
        <img src="/favicon-96x96.png" alt="" width="28" height="28" className="oa-icon" />
        <h2 className="oa-heading">
          <button ref={toggleRef} type="button" className="oa-toggle" aria-expanded={howOpen || installed} aria-controls="oa-more" onClick={() => setHowOpen((v) => !v)}>
            <span id="oa-title" className="oa-title">{t('title')}</span>
            {!installed && <span className="oa-how">{t('steps')}<i className={`fas fa-chevron-down oa-chev${howOpen ? ' is-open' : ''}`} aria-hidden="true" /></span>}
          </button>
        </h2>
        <button type="button" onClick={dismiss} className="oa-close" aria-label={t('close')} title={t('close')}>
          <i className="fas fa-xmark" aria-hidden="true" />
        </button>
      </div>
      {prompt && !installed && (
        <div className="oa-actions">
          <button type="button" onClick={installNow} className="btn btn-gold oa-install" aria-disabled={asking || undefined}>
            <i className="fas fa-download me-2" aria-hidden="true" />{t('install')}
          </button>
        </div>
      )}
      <div id="oa-more" className="oa-more" hidden={!howOpen && !installed}>
        {installed ? (
          <>
            {data}
            <p ref={doneRef} tabIndex={-1} className="oa-small oa-line oa-done">{t('installed')}</p>
          </>
        ) : (
          <>
            <p className="oa-small oa-line">{t('body')}</p>
            {data}
            <ol className="oa-steps">
              {steps.map((step, i) => <li key={i}>{step}</li>)}
            </ol>
          </>
        )}
      </div>
    </aside>
  )
}
