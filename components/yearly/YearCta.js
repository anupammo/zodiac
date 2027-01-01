'use client'
// "Keep it in the app" on a yearly sign page (docs/YEARLY_2027.md "Register"): four ways
// to come back, each an existing flow:
//   1. Remember {sign}: MySignButton (this device only); saving also tells the install
//      banner the visitor is engaged (ENGAGED_EVENT).
//   2. Install the app: the browser's own prompt where it offers one, the iOS "Add to Home
//      Screen" hint on iPhone and iPad, "open in Safari/Chrome" inside in-app browsers;
//      hidden when already installed and where a browser offers no way to install.
//   3. Sign in with Google (only when accounts are on): syncs profiles, family and plans.
//      The account code is loaded on the tap, never with the page.
//   4. Morning reminder for {sign}: SignReminder (surface "yearly"); on the 1st of each
//      month its morning note is the month ahead (lib/push/signText.js).
// Vedic pages offer neither 1 nor 4: the saved sign (lib/mySign.js) and the morning note
// are the visitor's tropical sun sign everywhere in the app, and a rashi is usually a
// different sign, so saving 'aries' from Mesha's page would quietly change the visitor's
// sign. Those pages say so and link to the Western calculator instead (`vedic`).
import { useEffect, useRef, useState } from 'react'
import { useTranslations } from 'next-intl'
import { Link } from '@/i18n/navigation'
import MySignButton from '@/components/kit/MySignButton'
import SignReminder from '@/components/kit/SignReminder'
import { ENGAGED_EVENT, installOffer, clearInstallOffer, inAppBrowser, getIsStandalone, getIsIOS } from '@/components/InstallPrompt'
import { useMySign } from '@/lib/mySign'
import { track } from '@/lib/analytics'

const ACCOUNTS = process.env.NEXT_PUBLIC_ACCOUNTS === '1'

// Google's "G" mark (as components/account/GoogleButton.js; Google's sign-in branding).
const G = () => (
  <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true" focusable="false">
    <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.6 5.4 2.6 13.3l7.9 6.1C12.4 13.7 17.7 9.5 24 9.5z" />
    <path fill="#4285F4" d="M46.1 24.6c0-1.6-.1-3.1-.4-4.6H24v9h12.4c-.5 2.9-2.2 5.3-4.6 6.9l7.4 5.8c4.3-4 6.9-9.9 6.9-17.1z" />
    <path fill="#FBBC05" d="M10.5 28.6c-.5-1.4-.8-3-.8-4.6s.3-3.2.8-4.6l-7.9-6.1C1 16.6 0 20.2 0 24s1 7.4 2.6 10.7l7.9-6.1z" />
    <path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.4-5.8c-2.1 1.4-4.8 2.3-8.5 2.3-6.3 0-11.6-4.2-13.5-10l-7.9 6.1C6.6 42.6 14.6 48 24 48z" />
  </svg>
)

/** What this browser can do to install: 'prompt' | 'ios' | 'Safari' | 'Chrome' (in-app) | null. */
function useInstall() {
  const [how, setHow] = useState(null)
  useEffect(() => {
    if (getIsStandalone()) return undefined
    const inApp = inAppBrowser(window.navigator.userAgent)
    if (inApp) { setHow(inApp); return undefined }
    if (getIsIOS()) { setHow('ios'); return undefined }
    if (installOffer()) setHow('prompt')
    const offer = () => setHow('prompt')
    const done = () => setHow(null)
    window.addEventListener('beforeinstallprompt', offer)
    window.addEventListener('appinstalled', done)
    return () => { window.removeEventListener('beforeinstallprompt', offer); window.removeEventListener('appinstalled', done) }
  }, [])
  return [how, setHow]
}

/**
 * @param {{ slug: string, name: string, labels: { title: string, lead: string, installTitle: string,
 *   installHint: string, signIn: string, signInHint: string, remindHint: string },
 *   vedic?: { note: string, link: string, href: string } }} props
 */
export default function YearCta({ slug, name, labels, vedic }) {
  const ins = useTranslations('install')
  const mine = useMySign()
  const was = useRef(undefined)
  const [how, setHow] = useInstall()
  const [busy, setBusy] = useState(false)

  // Remembered here (not on load): the visitor engaged, so the install banner may show.
  useEffect(() => {
    if (was.current !== undefined && was.current !== slug && mine === slug) {
      window.dispatchEvent(new Event(ENGAGED_EVENT))
      track('yearly_cta', 'save')
    }
    was.current = mine
  }, [mine, slug])

  const install = async () => {
    const e = installOffer()
    if (!e) return
    track('yearly_cta', 'install')
    clearInstallOffer()
    e.prompt()
    try {
      const { outcome } = await e.userChoice
      track('pwa_prompt', outcome === 'accepted' ? 'accepted' : 'dismissed')
    } catch { /* prompt failed */ }
    setHow(null)
  }
  const signIn = () => {
    setBusy(true)
    track('yearly_cta', 'signin')
    import('@/lib/account/client')
      .then((m) => m.signInWithGoogle(window.location.pathname + window.location.search))
      .catch(() => setBusy(false))
  }

  return (
    <div className="ye-cta-grid">
      {vedic ? (
        <div className="ye-cta-item">
          <span className="ye-cta-icon" aria-hidden="true"><i className="fas fa-sun" /></span>
          <div className="ye-cta-body">
            <p className="ye-hint mt-0">{vedic.note}</p>
            <Link href={vedic.href} prefetch={false} className="btn btn-outline-cosmic btn-sm" onClick={() => track('yearly_cta', 'western')}>
              {vedic.link}<span aria-hidden="true"> →</span>
            </Link>
          </div>
        </div>
      ) : (
        <>
          <div className="ye-cta-item">
            <span className="ye-cta-icon" aria-hidden="true"><i className="fas fa-star" /></span>
            <div className="ye-cta-body">
              <MySignButton slug={slug} name={name} className="btn btn-outline-cosmic btn-sm" />
            </div>
          </div>
          <div className="ye-cta-item" onClickCapture={(e) => { if (e.target.closest('.kit-signpush-btn')) track('yearly_cta', 'remind') }}>
            <span className="ye-cta-icon" aria-hidden="true"><i className="fas fa-bell" /></span>
            <div className="ye-cta-body">
              <SignReminder slug={slug} name={name} surface="yearly" describedBy="ye-remind-hint" />
              <p className="ye-hint" id="ye-remind-hint">{labels.remindHint}</p>
            </div>
          </div>
        </>
      )}
      {how && (
        <div className="ye-cta-item">
          <span className="ye-cta-icon" aria-hidden="true"><i className="fas fa-mobile-screen" /></span>
          <div className="ye-cta-body">
            {how === 'prompt' ? (
              <button type="button" className="btn btn-outline-cosmic btn-sm" onClick={install}>
                <i className="fas fa-download me-2" aria-hidden="true" />{labels.installTitle}
              </button>
            ) : <p className="ye-cta-label">{labels.installTitle}</p>}
            <p className="ye-hint">
              {how === 'prompt' ? labels.installHint
                : how === 'ios' ? ins.rich('iosHint', { share: () => <i className="fas fa-arrow-up-from-bracket mx-1" role="img" aria-label={ins('share')} /> })
                  : ins('openInBrowser', { browser: how })}
            </p>
          </div>
        </div>
      )}
      {ACCOUNTS && (
        <div className="ye-cta-item">
          <span className="ye-cta-icon" aria-hidden="true"><i className="fas fa-rotate" /></span>
          <div className="ye-cta-body">
            <button type="button" className="btn btn-google btn-sm" onClick={signIn} disabled={busy} aria-busy={busy}>
              <G /><span>{labels.signIn}</span>
            </button>
            <p className="ye-hint">{labels.signInHint}</p>
          </div>
        </div>
      )}
    </div>
  )
}
