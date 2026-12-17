'use client'
import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { useTranslations, useLocale } from 'next-intl'
import QRCode from 'qrcode'
import Icon3D from '@/components/Icon3D'
import ConfirmSheet from '@/components/ConfirmSheet'
import { useAnnounce } from '@/components/LiveRegion'
import { createFamily, syncNow, syncStatus, inviteUrl, leaveFamily, deleteSharedCopy } from '@/lib/wellness/familyClient'
import { intlLocale } from '@/i18n/routing'

function useSyncStatus() {
  return useSyncExternalStore(syncStatus.subscribe, syncStatus.get, syncStatus.get)
}

function ago(ms, locale) {
  const s = Math.round((ms - Date.now()) / 1000)
  const rtf = new Intl.RelativeTimeFormat(intlLocale(locale), { numeric: 'auto' })
  if (Math.abs(s) < 60) return rtf.format(s, 'second')
  if (Math.abs(s) < 3600) return rtf.format(Math.round(s / 60), 'minute')
  return rtf.format(Math.round(s / 3600), 'hour')
}

/** "Share with your family" card on the Family page. */
export default function FamilyShare({ state }) {
  const t = useTranslations('familySync')
  const locale = useLocale()
  const st = useSyncStatus()
  const [busy, setBusy] = useState(false)
  const [qr, setQr] = useState(null)
  const [copied, setCopied] = useState(false)
  const [, tick] = useState(0)
  const [confirm, setConfirm] = useState(null) // 'leave' | 'delete' | null
  const announce = useAnnounce()
  const app = useTranslations('app')
  const fam = state.family
  const url = fam ? inviteUrl(fam, locale) : null

  useEffect(() => {
    if (!url) { setQr(null); return }
    QRCode.toDataURL(url, { margin: 1, width: 240, color: { dark: '#1a0533', light: '#ffffff' } }).then(setQr).catch(() => setQr(null))
  }, [url])
  useEffect(() => { const i = setInterval(() => tick((n) => n + 1), 30_000); return () => clearInterval(i) }, [])

  const invite = async () => { setBusy(true); try { await createFamily() } finally { setBusy(false) } }
  const copy = async () => { try { await navigator.clipboard.writeText(url); setCopied(true); announce(t('copied')); setTimeout(() => setCopied(false), 2500) } catch { /* blocked */ } }
  const nativeShare = async () => { try { await navigator.share({ title: t('title'), text: t('inviteText'), url }) } catch { /* cancelled */ } }
  const statusText = st.state === 'syncing' ? t('syncing')
    : st.state === 'retrying' ? t('retrying')
    : st.state === 'error' ? (st.error === 'too-large' ? app('syncTooLarge') : t('syncError'))
    : st.state === 'gone' ? t('gone')
    : st.at ? t('synced', { time: ago(st.at, locale) }) : t('syncedNever')
  // Speak only what needs attention (a failed or ended sync) and the result of a tap on "Sync now";
  // background syncs stay quiet. The status line itself is visual.
  const asked = useRef(false)
  const prev = useRef(st.state)
  useEffect(() => {
    if (prev.current === st.state) return
    prev.current = st.state
    if (st.state === 'syncing') return
    if (st.state === 'error' || st.state === 'gone' || asked.current) announce(statusText)
    asked.current = false
  }, [st.state]) // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <section className="glass p-3 p-md-4 mb-4" aria-labelledby="fam-share-title">
      <div className="d-flex align-items-center gap-3 mb-2">
        <Icon3D name="family" size={48} />
        <div className="flex-grow-1">
          <h2 id="fam-share-title" className="app-section-title m-0">{t('title')}</h2>
          <span className="e2e-pill"><i className="fas fa-lock me-1" aria-hidden="true" />{t('e2e')}</span>
        </div>
      </div>
      <p className="muted small mb-3">{t('text')}</p>

      {!fam ? (
        <button type="button" className="btn btn-gold px-4" style={{ color: '#1a0533' }} onClick={invite} disabled={busy || !state.members.length}>
          <i className="fas fa-user-plus me-2" aria-hidden="true" />{busy ? t('creating') : t('invite')}
        </button>
      ) : (
        <div className="row g-3 align-items-start">
          <div className="col-md-7">
            <label htmlFor="invite-link" className="small muted mb-1">{t('linkLabel')}</label>
            <div className="d-flex gap-2 mb-2">
              <input id="invite-link" className="form-control form-control-sm bg-transparent text-reset" readOnly value={url} onFocus={(e) => e.target.select()} style={{ borderColor: 'var(--glass-border)' }} />
              <button type="button" className="btn btn-sm btn-outline-cosmic text-nowrap" onClick={copy}>{copied ? t('copied') : t('copy')}</button>
            </div>
            <div className="d-flex flex-wrap gap-2 mb-2">
              <a className="btn btn-sm btn-cosmic" href={`https://wa.me/?text=${encodeURIComponent(`${t('inviteText')} ${url}`)}`} target="_blank" rel="noopener noreferrer">
                <i className="fab fa-whatsapp me-1" aria-hidden="true" />{t('whatsapp')}
              </a>
              {typeof navigator !== 'undefined' && navigator.share && (
                <button type="button" className="btn btn-sm btn-outline-cosmic" onClick={nativeShare}><i className="fas fa-share-nodes me-1" aria-hidden="true" />{t('shareInvite')}</button>
              )}
            </div>
            <p className="small text-warning mb-2"><i className="fas fa-triangle-exclamation me-1" aria-hidden="true" />{t('warning')}</p>
            <p className="small mb-2">
              <span className={`sync-dot ${st.state}`} aria-hidden="true" /> {statusText} · {t('shared', { count: state.members.length })}
            </p>
            <div className="d-flex flex-wrap gap-2">
              <button type="button" className="btn btn-sm btn-outline-cosmic" onClick={() => { asked.current = true; syncNow({ force: true }) }} disabled={st.state === 'syncing'}><i className="fas fa-rotate me-1" aria-hidden="true" />{t('syncNow')}</button>
              <button type="button" className="btn btn-sm btn-outline-cosmic" onClick={() => setConfirm('leave')}>{t('leave')}</button>
              <button type="button" className="btn btn-sm btn-danger-soft" onClick={() => setConfirm('delete')}>{t('deleteShared')}</button>
            </div>
          </div>
          <div className="col-md-5 text-center">
            {qr && <img src={qr} width={180} height={180} alt={t('qrLabel')} className="qr-code" />}
            <p className="small muted mt-2 mb-0">{t('qrLabel')}</p>
          </div>
        </div>
      )}
      <ConfirmSheet open={confirm === 'leave'} title={t('leaveConfirm')} message={t('leaveText')} confirmLabel={app('leaveAction')}
        onConfirm={() => leaveFamily()} onClose={() => setConfirm(null)} />
      <ConfirmSheet open={confirm === 'delete'} title={t('deleteConfirm')} message={t('deleteText')} confirmLabel={app('deleteAllAction')}
        onConfirm={() => deleteSharedCopy()} onClose={() => setConfirm(null)} />
    </section>
  )
}
