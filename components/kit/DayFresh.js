'use client'
// Sign pages are renewed just after midnight, India time (lib/dayExpiry.js), but a copy cached
// by the browser or the service worker can still show yesterday under "Today". This notices it in the
// browser and points to the horoscope page, which always composes the current site day.
import { useEffect, useState } from 'react'
import { useTranslations } from 'next-intl'
import { Link } from '@/i18n/navigation'
import { siteDayKey } from '@/lib/siteDay'

export default function DayFresh({ dayKey, href }) {
  const k = useTranslations('kit')
  const [stale, setStale] = useState(false)
  useEffect(() => {
    const check = () => setStale(siteDayKey() > dayKey)
    check()
    document.addEventListener('visibilitychange', check)
    return () => document.removeEventListener('visibilitychange', check)
  }, [dayKey])
  if (!stale) return null
  return (
    <p className="kit-fresh" role="status">
      <i className="fas fa-sun me-2" aria-hidden="true" />
      <Link href={href} prefetch={false}>{k('newDay')}<span aria-hidden="true"> →</span></Link>
    </p>
  )
}
