'use client'
// A gentle prompt on Today for guests who have profiles: back them up with Google.
// Hidden once signed in, or for 30 days after "Not now".
import { useEffect, useState, useSyncExternalStore } from 'react'
import { useTranslations } from 'next-intl'
import GoogleButton from './GoogleButton'
import { accountsEnabled, accountStore } from '@/lib/account/client'

const KEY = 'zodiacsign.backupNudge'

export default function BackupCard({ members }) {
  const t = useTranslations('account')
  const { meta } = useSyncExternalStore(accountStore.subscribe, accountStore.get, accountStore.server)
  const [hidden, setHidden] = useState(true)
  useEffect(() => {
    let until = 0
    try { until = Number(localStorage.getItem(KEY)) || 0 } catch { /* blocked */ }
    setHidden(Date.now() < until)
  }, [])
  if (!accountsEnabled || meta.user || hidden || !members) return null
  const later = () => { try { localStorage.setItem(KEY, String(Date.now() + 30 * 86400000)) } catch { /* blocked */ } setHidden(true) }
  return (
    <section className="col-12" aria-labelledby="backup-title">
      <div className="glass p-3 p-md-4 d-flex flex-wrap align-items-center gap-3">
        <i className="fas fa-cloud-arrow-up fa-2x" style={{ color: 'var(--color-gold)' }} aria-hidden="true" />
        <div className="flex-grow-1" style={{ minWidth: 220 }}>
          <h2 id="backup-title" className="app-section-title mb-1">{t('nudgeTitle')}</h2>
          <p className="small muted mb-0">{t('nudgeText', { count: members })}</p>
        </div>
        <div className="d-flex flex-wrap gap-2">
          <GoogleButton />
          <button type="button" className="btn btn-link muted" onClick={later}>{t('notNow')}</button>
        </div>
      </div>
    </section>
  )
}
