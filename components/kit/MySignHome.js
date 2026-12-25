'use client'
// Home page islands for a returning visitor who chose "Remember my sign": the hero
// badge becomes "Your day, {sign}" and a small "Today for {sign}" card shows today's
// colour, number and best hour. The card itself is a separate chunk, fetched only when a sign is remembered.
// New visitors see the original badge and no card.
import dynamic from 'next/dynamic'
import { useTranslations } from 'next-intl'
import { Link } from '@/i18n/navigation'
import { useMySign } from '@/lib/mySign'
import { track } from '@/lib/analytics'

// First-time visitors never download the card (or the kit tables it reads).
const HomeTodayCard = dynamic(() => import('./HomeTodayCard'), { ssr: false })

/** The hero badge; `children` is the original badge, kept for new visitors. */
export function HomePill({ names, children }) {
  const k = useTranslations('kit')
  const mine = useMySign()
  if (!mine) return children
  return (
    <Link href={`/horoscope?sign=${mine}`} prefetch={false} className="badge-gold hero-badge kit-pill" onClick={() => track('kit_today', 'pill')}>
      <i className="fas fa-star me-1" aria-hidden="true" />
      {k('homePill', { sign: names[mine] })}<span aria-hidden="true">&nbsp;→</span>
    </Link>
  )
}


export function HomeToday({ signs }) {
  const mine = useMySign()
  const sign = mine && signs.find((s) => s.slug === mine)
  return sign ? <HomeTodayCard sign={sign} /> : null
}
