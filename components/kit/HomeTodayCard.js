'use client'
// The home "Today for {sign}" card (loaded only for a visitor with a remembered sign).
// It uses the site day (India time, lib/siteDay.js), like the sign pages and the
// horoscope page, and prints that date, so the values always match across the site.
import { useEffect, useState } from 'react'
import { useTranslations, useLocale } from 'next-intl'
import { intlLocale } from '@/i18n/routing'
import { Link } from '@/i18n/navigation'
import { setMySign } from '@/lib/mySign'
import { dayLuck } from '@/lib/kit/rules'
import { siteDayKey } from '@/lib/siteDay'
import { track } from '@/lib/analytics'
import { useAnnounce } from '@/components/LiveRegion'
import DayLuck from './DayLuck'

export default function HomeTodayCard({ sign }) {
  const k = useTranslations('kit')
  const locale = useLocale()
  const announce = useAnnounce()
  const [key, setKey] = useState(null)
  useEffect(() => {
    const sync = () => setKey(siteDayKey())
    sync()
    document.addEventListener('visibilitychange', sync)
    return () => document.removeEventListener('visibilitychange', sync)
  }, [])
  if (!key) return null
  // "Not my sign": forget it, then take the visitor to the finder's date field.
  const notMine = () => {
    setMySign(null)
    track('my_sign', 'clear')
    announce?.(k('forgotten'))
    const input = document.getElementById('birth-date')
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    input?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'center' })
    input?.focus({ preventScroll: true })
  }
  return (
    <section className="glass kit-home-card" aria-labelledby="kit-home-title">
      <img src={sign.image} width={56} height={56} alt="" className="sign-glyph" decoding="async" />
      <div className="kit-home-main">
        <div className="kit-home-head">
          <h2 id="kit-home-title" className="kit-home-title">{k('todayFor', { sign: sign.name })}</h2>
          <time dateTime={key} className="kit-date">{new Intl.DateTimeFormat(intlLocale(locale), { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }).format(new Date(`${key}T12:00:00Z`))}</time>
        </div>
        <DayLuck luck={dayLuck(sign.slug, key)} compact />
      </div>
      <div className="kit-home-actions">
        <Link href={`/horoscope?sign=${sign.slug}`} prefetch={false} className="btn btn-gold btn-sm" style={{ color: '#0d0221' }} onClick={() => track('kit_today', 'home')}>
          {k('openDay')}<span aria-hidden="true">&nbsp;→</span>
        </Link>
        <button type="button" className="btn btn-outline-cosmic btn-sm" onClick={notMine}>{k('notMySign')}</button>
      </div>
    </section>
  )
}
