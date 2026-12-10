'use client'
import { useTranslations } from 'next-intl'
import { Link, usePathname } from '@/i18n/navigation'

// iOS-style bottom tab bar on phones and tablets (hidden on large screens).
export default function TabBar() {
  const t = useTranslations('nav')
  const pathname = usePathname()
  const tabs = [
    { href: '/', icon: 'fa-house', label: t('home') },
    { href: '/today', icon: 'fa-circle-check', label: t('today') },
    { href: '/horoscope', icon: 'fa-moon', label: t('horoscope') },
    { href: '/family', icon: 'fa-people-roof', label: t('family') },
    { href: '/achievements', icon: 'fa-trophy', label: t('awards') },
  ]
  return (
    <nav className="tabbar d-lg-none" aria-label={t('appNav')}>
      <ul>
        {tabs.map(({ href, icon, label }) => {
          const active = href === '/' ? pathname === '/' : pathname.startsWith(href)
          return (
            <li key={href}>
              <Link href={href} className={active ? 'active' : ''} aria-current={active ? 'page' : undefined}>
                <i className={`fas ${icon}`} aria-hidden="true" />
                <span>{label}</span>
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
