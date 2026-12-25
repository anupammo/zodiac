'use client'
// The home "Today for {sign}" card (loaded only for a visitor with a remembered sign).
import { useEffect, useState } from 'react'
import { useTranslations } from 'next-intl'
import { Link } from '@/i18n/navigation'
import { setMySign } from '@/lib/mySign'
import { dayLuck } from '@/lib/kit/rules'
import { track } from '@/lib/analytics'
import DayLuck from './DayLuck'

const localKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

export default function HomeTodayCard({ sign }) {
  const k = useTranslations('kit')
  const [key, setKey] = useState(null)
  useEffect(() => { setKey(localKey()) }, [])
  if (!key) return null
  const change = () => {
    setMySign(null)
    track('my_sign', 'clear')
    document.getElementById('finder')?.scrollIntoView({ behavior: 'smooth' })
  }
  return (
    <section className="glass kit-home-card" aria-labelledby="kit-home-title">
      <img src={sign.image} width={56} height={56} alt="" className="sign-glyph" decoding="async" />
      <div className="kit-home-main">
        <h2 id="kit-home-title" className="kit-home-title">{k('todayFor', { sign: sign.name })}</h2>
        <DayLuck luck={dayLuck(sign.slug, key)} compact />
      </div>
      <div className="kit-home-actions">
        <Link href={`/horoscope?sign=${sign.slug}`} prefetch={false} className="btn btn-gold btn-sm" style={{ color: '#0d0221' }} onClick={() => track('kit_today', 'home')}>
          {k('openDay')}<span aria-hidden="true">&nbsp;→</span>
        </Link>
        <button type="button" className="btn btn-outline-cosmic btn-sm" onClick={change}>{k('changeSign')}</button>
      </div>
    </section>
  )
}
