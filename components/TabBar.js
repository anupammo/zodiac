'use client'
import { useLinkStatus } from 'next/link'
import { useTranslations } from 'next-intl'
import { Link } from '@/i18n/navigation'
import useChromePath from '@/components/useChromePath'

// Explore groups the astrology pages; its tab stays lit on each of them.
const EXPLORE = ['/explore', '/signs', '/compatibility', '/panchang', '/kundli', '/eclipse', '/achievements']
const under = (pathname, href) => pathname === href || pathname.startsWith(href + '/')

// Lives inside the Link so it can read that link's navigation state: the icon
// lights up as soon as the tab is pressed, before the next page arrives.
function TabLinkInner({ icon, label }) {
  const { pending } = useLinkStatus()
  return (
    <>
      <i className={`fas ${icon} ${pending ? 'pending' : ''}`} aria-hidden="true" />
      <span>{label}</span>
    </>
  )
}

// iOS-style bottom tab bar on phones and tablets (hidden on large screens).
export default function TabBar() {
  const t = useTranslations('nav')
  const pathname = useChromePath()
  const tabs = [
    { href: '/', icon: 'fa-house', label: t('home'), active: pathname === '/' },
    { href: '/today', icon: 'fa-circle-check', label: t('today') },
    { href: '/horoscope', icon: 'fa-moon', label: t('horoscope') },
    { href: '/explore', icon: 'fa-compass', label: t('explore'), active: EXPLORE.some((h) => under(pathname, h)) },
    { href: '/family', icon: 'fa-people-roof', label: t('family') },
  ]
  return (
    <nav className="tabbar d-lg-none" aria-label={t('appNav')}>
      <ul>
        {tabs.map(({ href, icon, label, active = under(pathname, href) }) => (
          <li key={href}>
            <Link href={href} className={active ? 'active' : ''} aria-current={active ? 'page' : undefined}>
              <TabLinkInner icon={icon} label={label} />
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  )
}
