'use client'
// "Get the new app for the full-screen experience": shown by ./OldAppGate.js when the app
// installed from the old address opens this one (docs/MOVE.md "The old app on the canonical
// address"). A fixed card above the tab bar, drawn after hydration, so it never moves the page.
// One tap installs when the browser offers it; otherwise the steps for this phone.
import { useEffect, useState } from 'react'
import { useLocale, useTranslations } from 'next-intl'
import { track } from '@/lib/analytics'
import { CANONICAL_HOST, LEGACY_ORIGIN } from '@/lib/move/host'
import { RECORD_KEY } from '@/lib/move/stopOld'
import { localePath } from '@/lib/site'
import { OLD_APP_COUNTED, OLD_APP_DISMISSED, NEW_APP_SEEN } from '@/lib/pwa/oldApp'
import { installOffer, clearInstallOffer, getIsIOS } from '@/components/InstallPrompt'

const get = (s, k) => { try { return window[s].getItem(k) } catch { return null } }
const set = (s, k, v) => { try { window[s].setItem(k, v) } catch { /* storage blocked */ } }
// Data already brought over with the move page (lib/move/client.js writes this record).
const hasMoved = () => { try { return Boolean(JSON.parse(get('localStorage', RECORD_KEY) || 'null')?.summary) } catch { return false } }

export default function OldAppCard() {
  const t = useTranslations('oldApp')
  const install = useTranslations('install')
  const locale = useLocale()
  const [open, setOpen] = useState(true)
  // The steps fold away, so the card stays small over the page until asked.
  const [howOpen, setHowOpen] = useState(false)
  const [prompt, setPrompt] = useState(() => installOffer())
  const [installed, setInstalled] = useState(false)
  const [ios, setIos] = useState(false)
  const [moved, setMoved] = useState(false)

  useEffect(() => {
    setIos(getIsIOS())
    setMoved(hasMoved())
    // Counted once per tab (the card stays up through the tab's navigations and reloads).
    if (get('sessionStorage', OLD_APP_COUNTED) !== '1') { set('sessionStorage', OLD_APP_COUNTED, '1'); track('old_app', 'shown') }
    // components/InstallPrompt.js keeps the browser's prompt too (installOffer); this one
    // covers a prompt that arrives after the card is up.
    const onPrompt = (e) => { e.preventDefault(); setPrompt(e) }
    const onInstalled = () => { setInstalled(true); setPrompt(null); set('localStorage', NEW_APP_SEEN, '1') }
    window.addEventListener('beforeinstallprompt', onPrompt)
    window.addEventListener('appinstalled', onInstalled)
    return () => { window.removeEventListener('beforeinstallprompt', onPrompt); window.removeEventListener('appinstalled', onInstalled) }
  }, [])

  const installNow = async () => {
    if (!prompt) return
    const p = prompt
    clearInstallOffer()
    setPrompt(null)
    track('old_app', 'install')
    try {
      p.prompt()
      const { outcome } = await p.userChoice
      track('pwa_prompt', outcome === 'accepted' ? 'accepted' : 'dismissed')
      if (outcome === 'accepted') setInstalled(true)
    } catch { /* prompt failed: the steps show instead */ }
  }

  const dismiss = () => {
    set('localStorage', OLD_APP_DISMISSED, String(Date.now()))
    track('old_app', 'dismiss')
    setOpen(false)
    // The card is gone: keep keyboard and screen-reader users on the page, not on <body>.
    document.getElementById('main')?.focus({ preventScroll: true })
  }

  if (!open) return null

  const host = CANONICAL_HOST
  const steps = ios
    ? [t('iosOpen', { host }), install.rich('iosHint', { share: () => <i className="fas fa-arrow-up-from-bracket mx-1" role="img" aria-label={install('share')} /> }), t('iosRemove')]
    : [t('openChrome', { host }), t('installMenu'), t('removeOld')]
  // Only on Android: an iOS home-screen app keeps its own storage, which a browser tab can't reach.
  const bring = !moved && !ios && `${LEGACY_ORIGIN}${localePath(locale, '/')}?move=1`

  return (
    <aside className="oa-card" aria-labelledby="oa-title">
      <div className="oa-head">
        <img src="/favicon-96x96.png" alt="" width="36" height="36" className="oa-icon" />
        <div className="oa-text">
          <h2 id="oa-title" className="oa-title">{t('title')}</h2>
          <p className="oa-body">{installed ? t('installed') : t('body')}</p>
        </div>
        <button type="button" onClick={dismiss} className="oa-close" aria-label={t('close')} title={t('close')}>
          <i className="fas fa-xmark" aria-hidden="true" />
        </button>
      </div>
      {!installed && (
        <div className="oa-actions">
          {prompt && (
            <button type="button" onClick={installNow} className="btn btn-gold oa-install">
              <i className="fas fa-download me-2" aria-hidden="true" />{t('install')}
            </button>
          )}
          <button type="button" className="oa-how" aria-expanded={howOpen} aria-controls="oa-how" onClick={() => setHowOpen((v) => !v)}>
            {t('steps')}<i className={`fas fa-chevron-down oa-chev${howOpen ? ' is-open' : ''}`} aria-hidden="true" />
          </button>
        </div>
      )}
      <div id="oa-how" className="oa-more" hidden={!howOpen && !installed}>
        {!installed && (
          <ol className="oa-steps">
            {steps.map((step, i) => <li key={i}>{step}</li>)}
          </ol>
        )}
        {moved ? (
          <p className="oa-small oa-line"><i className="fas fa-circle-check text-gold me-1" aria-hidden="true" />{t('moved')}</p>
        ) : bring ? (
          <p className="oa-small oa-line"><a href={bring} className="oa-bring" onClick={() => track('old_app', 'bring')}>{t('bring')}<span aria-hidden="true">&nbsp;→</span></a></p>
        ) : null}
      </div>
    </aside>
  )
}
