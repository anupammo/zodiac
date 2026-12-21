'use client'
// Error boundary for every page under a locale. Keeps the header, tab bar and
// language: only the page area is replaced. Data on the phone is untouched.
import { useEffect } from 'react'
import { useTranslations } from 'next-intl'
import { usePathname } from '@/i18n/navigation'
import { reportClientError } from '@/components/ErrorReporter'
import { reloadForChunkError } from '@/lib/pwa/chunkReload'

export default function ErrorPage({ error, reset }) {
  const t = useTranslations('errors')
  const pathname = usePathname()

  useEffect(() => {
    // A deploy replaced the scripts this open tab was built with: reload once to get the new ones
    // (at most once a minute, only online; see lib/pwa/chunkReload.js).
    if (reloadForChunkError(error)) return
    reportClientError(error, pathname)
  }, [error]) // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="app-shell">
      <div className="container" style={{ maxWidth: 560 }}>
        <section className="glass p-4 p-md-5 text-center" role="alert" aria-labelledby="error-title">
          <div className="mb-3" aria-hidden="true" style={{ fontSize: '2.5rem', color: 'var(--color-gold)' }}>
            <i className="fas fa-meteor" />
          </div>
          <h1 id="error-title" className="h3 mb-2">{t('title')}</h1>
          <p className="muted mb-4">{t('body')}</p>
          <div className="d-flex flex-wrap gap-2 justify-content-center">
            <button type="button" className="btn btn-gold px-4" onClick={() => reset()}>
              <i className="fas fa-rotate-right me-2" aria-hidden="true" />{t('retry')}
            </button>
            <button type="button" className="btn btn-outline-cosmic px-4" onClick={() => window.location.reload()}>
              {t('reload')}
            </button>
          </div>
        </section>
      </div>
    </div>
  )
}
