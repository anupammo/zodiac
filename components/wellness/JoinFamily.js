'use client'
import { useEffect, useState } from 'react'
import { useTranslations } from 'next-intl'
import { Link, useRouter } from '@/i18n/navigation'
import { useWellness } from '@/lib/wellness/store'
import { previewFamily, joinFamily } from '@/lib/wellness/familyClient'
import Icon3D from '@/components/Icon3D'
import { Avatar } from './shared'

/** Opened from an invite link: /family/join#<id>.<key>. The key stays in the #fragment. */
export default function JoinFamily() {
  const t = useTranslations('familySync')
  const router = useRouter()
  const state = useWellness()
  const [preview, setPreview] = useState(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    previewFamily(window.location.hash).then(setPreview).catch(() => setPreview({ error: 'network' }))
  }, [])

  const join = async () => {
    setBusy(true)
    try {
      await joinFamily(preview)
      // Remove the key from the address bar and history.
      window.history.replaceState(null, '', window.location.pathname)
      router.push('/family')
    } catch {
      setPreview({ error: 'network' })
      setBusy(false)
    }
  }

  return (
    <div className="app-shell">
      <div className="container" style={{ maxWidth: 640 }}>
        <section className="glass empty-hero" aria-labelledby="join-title">
          <div className="icon-cluster" aria-hidden="true">{['family', 'heart', 'star'].map((n) => <Icon3D key={n} name={n} size={56} />)}</div>
          <h1 id="join-title" className="app-title mb-3">{t('joinTitle')}</h1>
          {!preview && <p className="muted" role="status">{t('joinLoading')}</p>}
          {preview?.error && (
            <>
              <p className="text-warning" role="alert">{t(preview.error === 'gone' ? 'joinGone' : preview.error === 'invalid' ? 'joinInvalid' : 'joinNetwork')}</p>
              <Link href="/family" className="btn btn-gold px-4 mt-2">{t('goToFamily')}</Link>
            </>
          )}
          {preview?.data && (
            <>
              <p className="muted">{t('joinPreview')}</p>
              <ul className="list-unstyled d-flex flex-wrap justify-content-center gap-2 mb-3">
                {preview.data.members.map((m) => (
                  <li key={m.id} className="member-chip"><Avatar member={m} />{m.name}</li>
                ))}
              </ul>
              {state?.members?.length > 0 && <p className="small muted">{t('joinMerge')}</p>}
              {state?.family && state.family.id !== preview.cred.id && <p className="small text-warning">{t('joinReplace')}</p>}
              <span className="e2e-pill mb-3 d-inline-block"><i className="fas fa-lock me-1" aria-hidden="true" />{t('e2e')}</span>
              <div className="d-flex justify-content-center gap-2 mt-2">
                <button type="button" className="btn btn-gold px-4" style={{ color: '#1a0533' }} onClick={join} disabled={busy || !state}>{t('joinButton')}</button>
                <button type="button" className="btn btn-outline-cosmic px-4" onClick={() => router.push('/')}>{t('joinCancel')}</button>
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  )
}
