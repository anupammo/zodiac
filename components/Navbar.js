'use client'
import { useState, useEffect, useRef, useCallback, useSyncExternalStore } from 'react'
import { useTranslations, useLocale } from 'next-intl'
import { Link, usePathname } from '@/i18n/navigation'
import { accountsEnabled, accountStore } from '@/lib/account/client'
import { locales, localeNames, localeShort } from '@/i18n/routing'

const isActive = (pathname, href) => (href === '/' ? pathname === '/' : pathname === href || pathname.startsWith(href + '/'))

// A disclosure (button + list of links) for the desktop header. Only one is open
// at a time; it closes on Escape (focus returns to its button), on a press
// outside it, and when the page changes.
function Disclosure({ id, open, onToggle, onClose, label, buttonClass = '', buttonContent, active, align = 'end', children }) {
  const wrap = useRef(null)
  const button = useRef(null)
  useEffect(() => {
    if (!open) return
    const onDown = (e) => { if (!wrap.current?.contains(e.target)) onClose() }
    const onKey = (e) => {
      if (e.key === 'Escape') { e.stopPropagation(); onClose(); button.current?.focus() }
    }
    document.addEventListener('pointerdown', onDown)
    document.addEventListener('keydown', onKey)
    return () => { document.removeEventListener('pointerdown', onDown); document.removeEventListener('keydown', onKey) }
  }, [open, onClose])
  return (
    <div className={`nav-disclosure nav-disclosure-${align}`} ref={wrap}>
      <button
        ref={button}
        type="button"
        className={`${buttonClass} ${active ? 'active' : ''}`}
        aria-expanded={open}
        aria-controls={id}
        aria-label={label}
        onClick={onToggle}
      >
        {buttonContent}
      </button>
      <ul id={id} className="nav-popover" hidden={!open}>
        {children}
      </ul>
    </div>
  )
}

export default function Navbar() {
  const t = useTranslations('nav')
  const locale = useLocale()
  const pathname = usePathname() || '/'
  const [scrolled, setScrolled] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false) // phone menu
  const [openMenu, setOpenMenu] = useState(null) // desktop: 'tools' | 'lang' | 'account'
  const account = useSyncExternalStore(accountStore.subscribe, accountStore.get, accountStore.server)
  const close = useCallback(() => setOpenMenu(null), [])
  const toggle = (name) => () => setOpenMenu((m) => (m === name ? null : name))

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 30)
    window.addEventListener('scroll', handleScroll, { passive: true })
    return () => window.removeEventListener('scroll', handleScroll)
  }, [])
  useEffect(() => { setOpenMenu(null); setMenuOpen(false) }, [pathname])

  const accountLabel = account.meta.user ? t('account') : t('signIn')
  const main = [
    { href: '/today', label: t('today'), icon: 'fa-circle-check' },
    { href: '/horoscope', label: t('horoscope'), icon: 'fa-moon' },
    { href: '/signs', label: t('signsShort'), icon: 'fa-star' },
    { href: '/family', label: t('family'), icon: 'fa-people-roof' },
  ]
  const tools = [
    { href: '/panchang', label: t('panchang'), icon: 'fa-om' },
    { href: '/kundli', label: t('kundli'), icon: 'fa-dharmachakra' },
    { href: '/compatibility', label: t('compatibility'), icon: 'fa-heart' },
    { href: '/eclipse', label: t('eclipse'), icon: 'fa-circle-half-stroke' },
  ]
  const mine = [
    ...(accountsEnabled ? [{ href: '/account', label: accountLabel, icon: 'fa-circle-user' }] : []),
    { href: '/achievements', label: t('awards'), icon: 'fa-trophy' },
  ]
  // Phone menu (replaced by the compact bar and Explore tab in a later step).
  const phone = [
    { href: '/', label: t('home'), icon: 'fa-house' },
    main[0],
    main[1],
    { href: '/signs', label: t('signs'), icon: 'fa-star' },
    ...tools,
    main[3],
    ...mine,
  ]
  const toolsActive = tools.some(({ href }) => isActive(pathname, href))

  const item = ({ href, label, icon }, extra = {}) => {
    const active = isActive(pathname, href)
    return (
      <Link href={href} className={`${extra.className || ''} ${active ? 'active' : ''}`} aria-current={active ? 'page' : undefined} onClick={extra.onClick}>
        <i className={`fas ${icon}`} aria-hidden="true" />
        <span>{label}</span>
      </Link>
    )
  }

  return (
    <nav className={`navbar navbar-expand-lg navbar-cosmic fixed-top ${scrolled ? 'scrolled' : ''}`}>
      <div className="container">
        <Link href="/" className="navbar-brand d-flex align-items-center gap-2">
          <img src="/favicon-96x96.png" alt="" width="40" height="40" className="brand-mark" />
          <span>ZODIACSIGN</span>
        </Link>

        {/* Desktop: four destinations, Tools, then language and account. */}
        <ul className="navbar-nav nav-desktop ms-auto align-items-center">
          {main.map((l) => (
            <li className="nav-item" key={l.href}>{item(l, { className: 'nav-link d-flex align-items-center gap-2' })}</li>
          ))}
          <li className="nav-item">
            <Disclosure
              id="nav-tools"
              open={openMenu === 'tools'}
              onToggle={toggle('tools')}
              onClose={close}
              align="start"
              buttonClass="nav-link d-flex align-items-center gap-2"
              active={toolsActive}
              buttonContent={<>
                <i className="fas fa-toolbox" aria-hidden="true" />
                <span>{t('tools')}</span>
                <i className="fas fa-chevron-down nav-caret" aria-hidden="true" />
              </>}
            >
              {tools.map((l) => <li key={l.href}>{item(l)}</li>)}
            </Disclosure>
          </li>
        </ul>
        <div className="nav-cluster">
          <Disclosure
            id="nav-lang"
            open={openMenu === 'lang'}
            onToggle={toggle('lang')}
            onClose={close}
            buttonClass="nav-icon-btn"
            buttonContent={<>
              <i className="fas fa-globe" aria-hidden="true" />
              <span className="visually-hidden">{t('languageMenu')}</span>
              <span lang={locale}>{localeShort[locale]}</span>
            </>}
          >
            {locales.map((l) => (
              <li key={l}>
                <Link href={pathname} locale={l} hrefLang={l} lang={l} aria-current={l === locale ? 'true' : undefined}>
                  {localeNames[l]}
                </Link>
              </li>
            ))}
          </Disclosure>
          <Disclosure
            id="nav-account"
            open={openMenu === 'account'}
            onToggle={toggle('account')}
            onClose={close}
            label={t('account')}
            buttonClass="nav-icon-btn"
            active={mine.some(({ href }) => isActive(pathname, href))}
            buttonContent={<i className="fas fa-circle-user nav-account-icon" aria-hidden="true" />}
          >
            {mine.map((l) => <li key={l.href}>{item(l)}</li>)}
          </Disclosure>
        </div>

        {/* Phone */}
        <button
          className="navbar-toggler"
          type="button"
          onClick={() => setMenuOpen(!menuOpen)}
          aria-label={t('toggle')}
          aria-expanded={menuOpen}
          aria-controls="main-nav"
        >
          <span className="navbar-toggler-icon" />
        </button>
        <div id="main-nav" className={`collapse navbar-collapse nav-phone ${menuOpen ? 'show' : ''}`}>
          <ul className="navbar-nav">
            {phone.map((l) => (
              <li className="nav-item" key={l.href + l.label}>
                {item(l, { className: 'nav-link d-flex align-items-center gap-2', onClick: () => setMenuOpen(false) })}
              </li>
            ))}
            <li className="nav-item mt-2">
              <details className="lang-menu">
                <summary aria-label={t('languageMenu')}>
                  <i className="fas fa-globe" aria-hidden="true" />
                  <span lang={locale}>{localeNames[locale]}</span>
                  <i className="fas fa-chevron-down nav-caret" aria-hidden="true" />
                </summary>
                <ul>
                  {locales.map((l) => (
                    <li key={l}>
                      <Link href={pathname} locale={l} hrefLang={l} lang={l} aria-current={l === locale ? 'true' : undefined} onClick={() => setMenuOpen(false)}>
                        {localeNames[l]}
                      </Link>
                    </li>
                  ))}
                </ul>
              </details>
            </li>
          </ul>
        </div>
      </div>
    </nav>
  )
}
