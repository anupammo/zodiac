'use client'
import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { useTranslations, useLocale } from 'next-intl'
import Icon3D from '@/components/Icon3D'
import { Link } from '@/i18n/navigation'
import GoogleButton from './GoogleButton'
import ListRows from '@/components/ListRows'
import { useWellness } from '@/lib/wellness/store'
import { accountsEnabled, accountStore, syncNow, signOutHere, signOutEverywhere, deleteAccount, refresh, signInWithGoogle } from '@/lib/account/client'
import { CANONICAL_HOST, LEGACY_ORIGIN, isCanonicalHost } from '@/lib/move/host'
import { localePath } from '@/lib/site'
import { intlLocale } from '@/i18n/routing'
import { APP_VERSION, buildDate } from '@/lib/pwa/version'
import { storageState, askPersist } from '@/lib/pwa/persist'

function useAccount() { return useSyncExternalStore(accountStore.subscribe, accountStore.get, accountStore.server) }

function megabytes(locale, bytes) {
  const mb = bytes / (1024 * 1024)
  try { return new Intl.NumberFormat(intlLocale(locale), { style: 'unit', unit: 'megabyte', maximumFractionDigits: mb < 10 ? 1 : 0 }).format(mb) } catch { return `${mb.toFixed(1)} MB` }
}

/** Whether this device's data is kept under storage pressure, and how much space the app uses. */
function DeviceStorage() {
  const t = useTranslations('update')
  const locale = useLocale()
  const [st, setSt] = useState(null)
  const [busy, setBusy] = useState(false)
  useEffect(() => { storageState().then(setSt) }, [])
  if (!st) return null
  const keep = async () => {
    setBusy(true)
    await askPersist({ force: true })
    setSt(await storageState())
    setBusy(false)
  }
  return (
    <section className="glass p-3 p-md-4 mt-3" aria-labelledby="device-title">
      <h2 id="device-title" className="app-section-title">{t('storageTitle')}</h2>
      <p className="small mb-1" role="status">
        <i className={`fas ${st.persisted ? 'fa-lock' : 'fa-hard-drive'} me-2 text-gold`} aria-hidden="true" />
        {st.persisted ? t('storagePersisted') : t('storageBestEffort')}
      </p>
      {st.usage != null && <p className="small muted mb-0">{t('storageUsed', { size: megabytes(locale, st.usage) })}</p>}
      {!st.persisted && (
        <button type="button" className="btn btn-outline-cosmic mt-3" onClick={keep} disabled={busy}>
          <i className="fas fa-shield-halved me-2" aria-hidden="true" />{t('storageKeep')}
        </button>
      )}
    </section>
  )
}

function ago(locale, at) {
  if (!at) return ''
  const s = Math.round((Date.now() - at) / 1000)
  const rtf = new Intl.RelativeTimeFormat(intlLocale(locale), { numeric: 'auto' })
  if (s < 60) return rtf.format(0, 'second')
  if (s < 3600) return rtf.format(-Math.round(s / 60), 'minute')
  return rtf.format(-Math.round(s / 3600), 'hour')
}

export default function AccountView() {
  const t = useTranslations('account')
  const nav = useTranslations('nav')
  const foot = useTranslations('footer')
  const app = useTranslations('app')
  const up = useTranslations('update')
  const locale = useLocale()
  const state = useWellness()
  const { meta, status } = useAccount()
  const [checking, setChecking] = useState(true)
  const [error, setError] = useState('')
  // error=OAuthCallback: Google came back here but the sign-in was started on another address
  // (NextAuth: "State cookie was missing"). Say so, and offer to bring the data from there.
  const [movedHint, setMovedHint] = useState(false)
  const [busy, setBusy] = useState('')
  const dlg = useRef(null)
  const [, tick] = useState(0)

  // Confirm the session when the page opens, and surface sign-in errors from Google.
  useEffect(() => {
    const q = new URLSearchParams(window.location.search)
    const canonical = isCanonicalHost(window.location.host)
    const err = q.get('error')
    if (err && !canonical) setError(t('errorOldHost', { host: CANONICAL_HOST }))
    else if (err === 'OAuthCallback' || err === 'Callback') { setError(t('errorOAuthCallback', { old: new URL(LEGACY_ORIGIN).host, host: CANONICAL_HOST })); setMovedHint(true) }
    else if (err) setError(t('errorSignIn'))
    if (!accountsEnabled) { setChecking(false); return }
    // ?signin=google: "Sign in" was tapped on an old address with nothing to move (lib/move/client.js).
    const autoSignIn = canonical && q.get('signin') === 'google'
    refresh().then((u) => { if (autoSignIn && !u) return signInWithGoogle(localePath(locale, '/account')) }).catch(() => {}).finally(() => setChecking(false))
    const id = setInterval(() => tick((n) => n + 1), 30_000)
    return () => clearInterval(id)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const run = (name, fn) => async () => {
    setBusy(name); setError('')
    try { await fn() } catch { setError(t('errorGeneric')) } finally { setBusy('') }
  }
  const members = state?.members?.length || 0
  const user = meta.user
  // Pages that live in the desktop header and footer; on phones they are found here.
  const more = [
    { href: '/achievements', icon: 'fa-trophy', title: nav('awards') },
    { href: '/about', icon: 'fa-circle-info', title: nav('about') },
    { href: '/privacy', icon: 'fa-shield-halved', title: foot('privacy') },
    { href: '/terms', icon: 'fa-file-lines', title: foot('terms') },
    { href: '/feedback', icon: 'fa-comment-dots', title: foot('feedback') },
  ]

  return (
    <div className="app-shell">
      <div className="container" style={{ maxWidth: 760 }}>
        <header className="d-flex align-items-center gap-3 mb-4">
          <Icon3D name="star" size={60} />
          <div>
            <h1 className="app-title">{t('title')}</h1>
            <p className="app-subtitle">{user ? t('subtitleIn') : t('subtitleOut')}</p>
          </div>
        </header>

        {error && (
          <div className="alert alert-cosmic mb-3" role="alert">
            {error}
            {movedHint && <a className="d-block mt-2 fw-semibold text-reset" href={`${LEGACY_ORIGIN}${localePath(locale, '/')}?move=1`}>{t('moveFromOld')}</a>}
          </div>
        )}

        {!accountsEnabled ? (
          <section className="glass p-3 p-md-4"><p className="mb-0">{t('comingSoon')}</p></section>
        ) : checking && !user ? (
          <section className="glass p-3 p-md-4" aria-busy="true"><p className="muted mb-0" role="status">{t('checking')}</p></section>
        ) : !user ? (
          <section className="glass p-3 p-md-4" aria-labelledby="why-title">
            <h2 id="why-title" className="app-section-title">{t('whyTitle')}</h2>
            <ul className="guide-list mb-4">
              {t.raw('why').map((x) => <li key={x}>{x}</li>)}
            </ul>
            <GoogleButton className="w-100 mb-3" />
            <p className="small muted mb-1">{t('guestNote')}</p>
            <p className="small muted mb-0">{t.rich('privacyNote', { a: (c) => <Link href="/privacy" className="text-gold">{c}</Link> })}</p>
          </section>
        ) : (
          <>
            <section className="glass p-3 p-md-4 mb-3" aria-labelledby="who-title">
              <div className="d-flex align-items-center gap-3">
                {user.image
                  ? <img src={user.image} alt="" width={56} height={56} className="account-avatar" referrerPolicy="no-referrer" />
                  : <span className="account-avatar account-avatar-letter" aria-hidden="true">{(user.name || user.email || '?').slice(0, 1).toUpperCase()}</span>}
                <div className="flex-grow-1" style={{ minWidth: 0 }}>
                  <h2 id="who-title" className="app-section-title m-0 text-truncate">{user.name || t('you')}</h2>
                  <p className="muted small mb-0 text-truncate">{user.email}</p>
                </div>
              </div>
              <div className="account-sync mt-3" role="status" aria-live="polite">
                <i className={`fas ${status.state === 'error' ? 'fa-triangle-exclamation' : status.state === 'syncing' ? 'fa-rotate fa-spin' : status.state === 'offline' ? 'fa-wifi' : 'fa-cloud'} me-2`} aria-hidden="true" />
                {status.state === 'syncing' ? t('syncing')
                  : status.state === 'error' ? (status.error === 'too-large' ? app('syncTooLarge') : t('syncError'))
                  : status.state === 'offline' ? t('offline')
                  : status.at ? t('synced', { when: ago(locale, status.at) }) : t('notSyncedYet')}
                <span className="d-block small muted">{t('backedUp', { count: members })}</span>
              </div>
              <button type="button" className="btn btn-outline-cosmic mt-3" onClick={run('sync', syncNow)} disabled={busy === 'sync' || status.state === 'syncing'}>
                <i className="fas fa-rotate me-2" aria-hidden="true" />{t('syncNow')}
              </button>
            </section>

            <section className="glass p-3 p-md-4 mb-3" aria-labelledby="data-title">
              <h2 id="data-title" className="app-section-title">{t('dataTitle')}</h2>
              <p className="small muted">{t('dataText')}</p>
              <div className="d-flex flex-wrap gap-2">
                <a className="btn btn-outline-cosmic" href="/api/me/export" download>
                  <i className="fas fa-download me-2" aria-hidden="true" />{t('export')}
                </a>
              </div>
            </section>

            <section className="glass p-3 p-md-4" aria-labelledby="signout-title">
              <h2 id="signout-title" className="app-section-title">{t('signOutTitle')}</h2>
              <p className="small muted">{t('signOutText')}</p>
              <div className="d-flex flex-wrap gap-2 mb-4">
                <button type="button" className="btn btn-outline-cosmic" onClick={run('out', signOutHere)} disabled={Boolean(busy)}>
                  <i className="fas fa-right-from-bracket me-2" aria-hidden="true" />{t('signOut')}
                </button>
                <button type="button" className="btn btn-outline-cosmic" onClick={run('all', signOutEverywhere)} disabled={Boolean(busy)}>
                  <i className="fas fa-mobile-screen me-2" aria-hidden="true" />{t('signOutAll')}
                </button>
              </div>
              <h3 className="h6 text-danger-soft">{t('deleteTitle')}</h3>
              <p className="small muted">{t('deleteText')}</p>
              <button type="button" className="btn btn-danger-soft" onClick={() => dlg.current?.showModal()} disabled={Boolean(busy)}>
                <i className="fas fa-trash me-2" aria-hidden="true" />{t('delete')}
              </button>
            </section>

            <dialog ref={dlg} className="sheet" aria-labelledby="del-title" style={{ maxWidth: 440 }}>
              <h2 id="del-title" className="app-section-title">{t('deleteConfirmTitle')}</h2>
              <p>{t('deleteConfirmText')}</p>
              <form method="dialog" className="d-flex flex-wrap justify-content-end gap-2">
                <button className="btn btn-outline-cosmic" autoFocus>{t('cancel')}</button>
                <button type="button" className="btn btn-danger-soft" disabled={busy === 'del'}
                  onClick={run('del', async () => { await deleteAccount(); dlg.current?.close() })}>
                  {t('deleteConfirm')}
                </button>
              </form>
            </dialog>
          </>
        )}

        <DeviceStorage />

        <h2 id="more-title" className="app-section-title mt-4">{t('moreTitle')}</h2>
        <ListRows rows={more} labelledBy="more-title" />
        <p className="app-version small muted text-center mt-4 mb-0" suppressHydrationWarning>
          {up('version', { version: APP_VERSION, date: buildDate(locale) })}
        </p>
      </div>
    </div>
  )
}
