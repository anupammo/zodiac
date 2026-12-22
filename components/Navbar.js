'use client'
import { useState, useEffect, useRef, useCallback, useSyncExternalStore } from 'react'
import { useTranslations, useLocale } from 'next-intl'
import { Link, usePathname } from '@/i18n/navigation'
import useChromePath, { NOT_FOUND_PATH } from '@/components/useChromePath'
import { accountsEnabled, accountStore } from '@/lib/account/client'
import { locales, localeNames, localeShort } from '@/i18n/routing'
import { usePageChrome } from '@/components/PageChrome'

const EXPLORE = ['/signs', '/panchang', '/kundli', '/compatibility', '/eclipse']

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

// Phone top bar: what the path alone says about the page. A page can override
// the title or back link with <NavMeta /> (see components/PageChrome.js).
function routeChrome(pathname, t) {
  const seg = pathname.split('/').filter(Boolean)
  const explore = { href: '/explore', label: t('nav.explore') }
  if (!seg.length) return { home: true }
  const [first, second] = seg
  const titles = {
    today: t('nav.today'), horoscope: t('nav.horoscope'), family: t('nav.family'), explore: t('nav.explore'),
    signs: t('nav.signs'), panchang: t('nav.panchang'), kundli: t('nav.kundli'), compatibility: t('nav.compatibility'),
    eclipse: t('nav.eclipse'), achievements: t('nav.awards'), account: t('nav.account'), about: t('nav.about'),
    privacy: t('footer.privacy'), terms: t('footer.terms'), feedback: t('footer.feedback'),
  }
  if (second) {
    if (first === 'signs') return { title: '', back: { href: '/signs', label: t('nav.signs') } }
    if (first === 'compatibility') return { title: '', back: { href: '/compatibility', label: t('nav.compatibility') } }
    if (first === 'family') return { title: t('familySync.joinTitle'), back: { href: '/family', label: t('nav.family') } }
    return { title: '' }
  }
  // Pages reached from Explore or Account › More get a way back on phones too.
  const more = { href: '/account', label: t('nav.account') }
  const backs = { achievements: explore, about: more, privacy: more, terms: more, feedback: more }
  return { title: titles[first] || '', back: EXPLORE.includes('/' + first) ? explore : backs[first] }
}

export default function Navbar() {
  const t = useTranslations('nav')
  const tAll = useTranslations()
  const locale = useLocale()
  const pathname = useChromePath()
  // The language links keep the address as typed: on a 404 they lead to the
  // same 404 in the other language.
  const realPath = usePathname() || '/'
  const langPath = pathname === NOT_FOUND_PATH ? realPath : pathname
  const override = usePageChrome()
  const [scrolled, setScrolled] = useState(false)
  const [openMenu, setOpenMenu] = useState(null) // desktop: 'tools' | 'lang' | 'account'
  const sheet = useRef(null) // phone language sheet
  const account = useSyncExternalStore(accountStore.subscribe, accountStore.get, accountStore.server)
  const close = useCallback(() => setOpenMenu(null), [])
  const toggle = (name) => () => setOpenMenu((m) => (m === name ? null : name))
  const closeSheet = () => { if (sheet.current?.open) sheet.current.close() }

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 30)
    window.addEventListener('scroll', handleScroll, { passive: true })
    return () => window.removeEventListener('scroll', handleScroll)
  }, [])
  useEffect(() => { setOpenMenu(null); closeSheet() }, [pathname, locale])

  // Without accounts, /account is still the phone hub (About, Privacy, Achievements…),
  // so it must not promise a sign-in that isn't there.
  const accountLabel = accountsEnabled && !account.meta.user ? t('signIn') : t('account')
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
  const toolsActive = tools.some(({ href }) => isActive(pathname, href))

  const base = routeChrome(pathname, tAll)
  const chrome = override ? { ...base, ...override, back: override.back || base.back, title: override.title ?? base.title } : base

  const item = ({ href, label, icon }, extra = {}) => {
    const active = isActive(pathname, href)
    return (
      <Link href={href} className={`${extra.className || ''} ${active ? 'active' : ''}`} aria-current={active ? 'page' : undefined}>
        <i className={`fas ${icon}`} aria-hidden="true" />
        <span>{label}</span>
      </Link>
    )
  }

  return (
    <nav className={`navbar navbar-expand-lg navbar-cosmic fixed-top ${scrolled ? 'scrolled' : ''}`}>
      <div className="container">
        {/* Phone (<992px): one 44pt row. Back link or brand, the page title, then language and account. */}
        <div className="nav-compact">
          <div className="nav-compact-lead">
            {chrome.back ? (
              <Link href={chrome.back.href} className="nav-back" aria-label={t('back', { label: chrome.back.label })}>
                <i className="fas fa-chevron-left" aria-hidden="true" />
                <span>{chrome.back.label}</span>
              </Link>
            ) : (
              <Link href="/" className="nav-compact-brand" aria-label={chrome.home ? undefined : 'ZodiacSign'} aria-current={chrome.home ? 'page' : undefined}>
                <img src="/favicon-96x96.png" alt="" width="32" height="32" className="brand-mark" />
                {chrome.home && <span>ZODIACSIGN</span>}
              </Link>
            )}
          </div>
          <div className="nav-compact-title" aria-hidden={chrome.title ? undefined : 'true'}>{chrome.title}</div>
          <div className="nav-compact-trail">
            <button type="button" className="nav-icon-btn" aria-haspopup="dialog" onClick={() => sheet.current?.showModal()}>
              <i className="fas fa-globe" aria-hidden="true" />
              <span className="visually-hidden">{t('languageMenu')}</span>
              <span lang={locale}>{localeShort[locale]}</span>
            </button>
            <Link href="/account" className={`nav-icon-btn ${isActive(pathname, '/account') ? 'active' : ''}`} aria-current={isActive(pathname, '/account') ? 'page' : undefined}>
              <i className="fas fa-circle-user nav-account-icon" aria-hidden="true" />
              <span className="visually-hidden">{accountLabel}</span>
            </Link>
          </div>
          <dialog
            ref={sheet}
            className="sheet lang-sheet"
            aria-labelledby="lang-sheet-title"
            onClick={(e) => { if (e.target === e.currentTarget) closeSheet() }}
          >
            <div className="d-flex align-items-center justify-content-between mb-2">
              <h2 id="lang-sheet-title" className="app-section-title m-0">{t('language')}</h2>
              <button type="button" className="nav-icon-btn" onClick={closeSheet} aria-label={t('close')}>
                <i className="fas fa-xmark" aria-hidden="true" />
              </button>
            </div>
            <ul className="list-rows">
              {locales.map((l) => (
                <li key={l}>
                  <Link href={langPath} locale={l} hrefLang={l} lang={l} className="list-row" aria-current={l === locale ? 'true' : undefined} onClick={closeSheet}>
                    <span className="list-row-text"><span className="list-row-title">{localeNames[l]}</span></span>
                    {l === locale && <i className="fas fa-check list-row-check" aria-hidden="true" />}
                  </Link>
                </li>
              ))}
            </ul>
          </dialog>
        </div>

        {/* Desktop (>=992px): brand, four destinations, Tools, then language and account. */}
        <Link href="/" className="navbar-brand nav-wide align-items-center gap-2">
          <img src="/favicon-96x96.png" alt="" width="40" height="40" className="brand-mark" />
          <span>ZODIACSIGN</span>
        </Link>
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
                <Link href={langPath} locale={l} hrefLang={l} lang={l} className="nav-lang-option" aria-current={l === locale ? 'true' : undefined}>
                  <span>{localeNames[l]}</span>
                  {l === locale && <i className="fas fa-check ms-auto" aria-hidden="true" />}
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

      </div>
    </nav>
  )
}
