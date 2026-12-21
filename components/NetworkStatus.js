'use client'
// A small pill while the device is offline ("showing saved pages"), so a cached
// horoscope or Panchang never looks live, and a brief "Back online" after.
// Not shown on the offline fallback page, which says so itself.
import { useEffect, useState } from 'react'
import { useTranslations } from 'next-intl'

const BACK_MS = 3000

export default function NetworkStatus() {
  const t = useTranslations('update')
  const [state, setState] = useState(null) // null | 'offline' | 'online'

  useEffect(() => {
    let timer = null
    const offline = () => { clearTimeout(timer); setState('offline') }
    const online = () => {
      clearTimeout(timer)
      setState((s) => (s === 'offline' ? 'online' : s))
      timer = setTimeout(() => setState((s) => (s === 'online' ? null : s)), BACK_MS)
    }
    if (navigator.onLine === false) offline()
    window.addEventListener('offline', offline)
    window.addEventListener('online', online)
    return () => {
      clearTimeout(timer)
      window.removeEventListener('offline', offline)
      window.removeEventListener('online', online)
    }
  }, [])

  return (
    <div className="net-status-region" role="status" aria-live="polite">
      {state && (
        <p className={`net-status net-status-${state}`}>
          <i className={`fas ${state === 'offline' ? 'fa-cloud-arrow-down' : 'fa-wifi'} me-2`} aria-hidden="true" />
          {t(state === 'offline' ? 'offline' : 'online')}
        </p>
      )}
    </div>
  )
}
