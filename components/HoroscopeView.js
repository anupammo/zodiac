'use client'
import { useState, useEffect } from 'react'
import { useTranslations, useLocale } from 'next-intl'
import HoroscopeCard from '@/components/HoroscopeCard'
import { getAllSigns } from '@/lib/zodiacData'
import { getDailyHoroscope } from '@/lib/dailyHoroscope'
import { siteDayKey, noonOf, yearShown } from '@/lib/siteDay'
import { absoluteUrl } from '@/lib/seo'
import { Link } from '@/i18n/navigation'
import ShareBar from '@/components/ShareBar'
import SignGlyph from '@/components/SignGlyph'
import { intlLocale } from '@/i18n/routing'
import { composeDay, composeMonth, composeYear } from '@/lib/kit/compose'
import { getMySign, useMySign } from '@/lib/mySign'
import { track } from '@/lib/analytics'
import { DayBlock, MonthBlock, YearBlock } from '@/components/kit/Periods'
import MySignButton from '@/components/kit/MySignButton'

// The "Morning reminder" button shows only for the remembered sign, which is known only after
// mount anyway, so it is fetched then instead of being part of this page's first load.
function LazySignReminder(props) {
  const [C, setC] = useState(null)
  useEffect(() => { import('@/components/kit/SignReminder').then((m) => setC(() => m.default)).catch(() => {}) }, [])
  return C ? <C {...props} /> : null
}
import { useKitFmt } from '@/components/kit/fmt'

// `initialDate` (YYYY-MM-DD, the site day in India time) comes from the server so the
// first HTML already contains a real reading for search engines; the browser then
// re-checks the site day (an hourly cached page may be from yesterday) and again
// whenever the tab comes back. Every surface uses the same site day (lib/siteDay.js),
// so this page, the sign pages, the home card and the daily post always agree.
// The page header (PageHeader) is rendered by the page.
// `kitPools` (this language's do's and don'ts) and `skyFacts` (planet facts for the
// months and years around the server's day, lib/kit/sky.js) let the browser compose
// the day, month and year for the visitor's own date without any astronomy code.
export default function HoroscopeView({ initialDate, kitPools, skyFacts }) {
  const t = useTranslations('horoscope')
  const k = useTranslations('kit')
  const c = useTranslations('cosmic')
  const shareT = useTranslations('share')
  const terms = useTranslations('terms')
  const locale = useLocale()
  const f = useKitFmt()
  const signs = getAllSigns(locale)
  const [selectedSign, setSelectedSign] = useState('aries')
  const [period, setPeriod] = useState('daily')
  const [listOpen, setListOpen] = useState(false)
  const mine = useMySign()

  const sign = signs.find(s => s.slug === selectedSign)
  const [key, setKey] = useState(initialDate)
  useEffect(() => {
    const sync = () => setKey(siteDayKey())
    const params = new URLSearchParams(window.location.search)
    // A sign reminder links to the device's own date (?day=, lib/push/signText.js), which can be a day
    // off India's: honour it within ±1 day of the site day (the facts cover that), so the page shows
    // the same colour, number and do as the notification. Coming back later shows the current day.
    const wantedDay = params.get('day')
    const site = siteDayKey()
    const off = /^\d{4}-\d{2}-\d{2}$/.test(wantedDay || '') ? Math.round((Date.parse(`${wantedDay}T00:00:00Z`) - Date.parse(`${site}T00:00:00Z`)) / 86400000) : NaN
    setKey(Math.abs(off) <= 1 ? wantedDay : site)
    document.addEventListener('visibilitychange', sync)
    // Deep link from the home hero's reveal: /horoscope?sign=leo opens that sign's reading;
    // otherwise the visitor's remembered sign. Read on the client, so the page stays static.
    const wanted = params.get('sign')
    const start = (wanted && signs.some((s) => s.slug === wanted)) ? wanted : getMySign()
    if (start) setSelectedSign(start)
    const wantedPeriod = params.get('period')
    if (['daily', 'weekly', 'monthly', 'yearly'].includes(wantedPeriod)) setPeriod(wantedPeriod)
    return () => document.removeEventListener('visibilitychange', sync)
  }, [])
  const horoscope = getDailyHoroscope(selectedSign, noonOf(key), locale)
  const day = composeDay(selectedSign, key, kitPools, skyFacts, f.date)
  const month = composeMonth(selectedSign, key.slice(0, 7), kitPools, skyFacts, f.date)
  const year = composeYear(selectedSign, yearShown(key), kitPools, skyFacts, key, f.date)
  const dateLabel = new Intl.DateTimeFormat(intlLocale(locale), { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${key}T12:00:00Z`))
  const isMine = mine === selectedSign

  const periods = [
    { id: 'daily', label: t('daily'), icon: 'fa-sun' },
    { id: 'weekly', label: t('weekly'), icon: 'fa-calendar-week' },
    { id: 'monthly', label: t('monthly'), icon: 'fa-calendar-alt' },
    { id: 'yearly', label: k('yearly'), icon: 'fa-seedling' },
  ]
  const choose = (slug) => { setSelectedSign(slug); setListOpen(false) }
  const shareText = sign && k('shareToday', { sign: sign.name, color: c(`colors.${day.luck.color}`), number: f.num(day.luck.number), do: day.do[0].text })

  return (
    <>
      {/* Main content */}
      <section className="section-dark py-5">
        <div className="container">
          <div className="row g-5">
            {/* Sign Selector. With a remembered sign, phones fold it behind "Change sign"
                (CSS on html[data-mysign], set before paint by MySignScript). */}
            <div className="col-lg-3">
              <div className={`cosmic-card p-3 mb-4 kit-signlist${listOpen ? ' is-open' : ''}`}>
                <button type="button" className="kit-signlist-toggle" aria-expanded={listOpen} aria-controls="sign-list" onClick={() => setListOpen((o) => !o)}>
                  <i className="fas fa-arrow-right-arrow-left me-2" aria-hidden="true" />{k('otherSign')}
                  <i className="fas fa-chevron-down ms-auto" aria-hidden="true" />
                </button>
                <div id="sign-list" className="kit-signlist-body">
                <h2 id="select-sign" className="eyebrow mb-3">
                  {t('selectSign')}
                </h2>
                <div className="d-flex flex-column gap-1" role="group" aria-labelledby="select-sign">
                  {signs.map(s => (
                    <button
                      key={s.slug}
                      type="button"
                      aria-pressed={selectedSign === s.slug}
                      onClick={() => choose(s.slug)}
                      style={{
                        background: selectedSign === s.slug ? 'rgba(108,63,197,0.25)' : 'transparent',
                        border: selectedSign === s.slug ? '1px solid rgba(108,63,197,0.5)' : '1px solid transparent',
                        borderRadius: 10,
                        padding: '0.5rem 0.75rem',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.6rem',
                        transition: 'all 0.2s ease',
                        width: '100%',
                        textAlign: 'start',
                        color: selectedSign === s.slug ? 'var(--color-text-primary)' : 'var(--color-text-muted)',
                      }}
                    >
                      <SignGlyph sign={s} size={28} />
                      <div>
                        <div style={{ fontFamily: 'var(--font-heading)', fontSize: '0.85rem', fontWeight: 600 }}>
                          {s.name}
                          {mine === s.slug && <i className="fas fa-star kit-mine-star" role="img" aria-label={k('remembered')} />}
                        </div>
                        <div style={{ fontSize: 'var(--fs-footnote)', opacity: 0.8 }}>{s.dates.tropical}</div>
                      </div>
                    </button>
                  ))}
                </div>
                </div>
              </div>
            </div>

            {/* Horoscope Display */}
            <div className="col-lg-9">
              {sign && (
                <>
                  {/* Sign header */}
                  <div className="d-flex flex-wrap align-items-center gap-3 mb-4">
                    <SignGlyph sign={sign} size={72} style={{ filter: 'drop-shadow(0 0 15px rgba(212,175,55,0.4))' }} />
                    <div className="flex-grow-1">
                      <h2 style={{ fontFamily: 'var(--font-heading)', fontSize: '2rem', margin: 0 }}>
                        {isMine ? k('yourDay', { sign: sign.name }) : sign.name}
                      </h2>
                      <p style={{ color: 'var(--color-text-muted)', margin: 0 }}>
                        {sign.dates.tropical} · {t('ruledBy', { planet: terms(`planets.${sign.planet}`) })}
                      </p>
                      <p style={{ color: 'var(--color-gold)', margin: 0, fontSize: '0.9rem' }}>
                        <time dateTime={horoscope.date}>{t('forDate', { date: dateLabel })}</time>
                      </p>
                    </div>
                    <MySignButton slug={sign.slug} name={sign.name} />
                    {/* Your day: the morning reminder for this sign (its panel opens on a new row of this header). */}
                    {isMine && (
                      <LazySignReminder slug={sign.slug} name={sign.name} surface="horoscope"
                        preview={{ color: c(`colors.${day.luck.color}`), number: f.num(day.luck.number), dos: day.do.map((x) => x.text) }} />
                    )}
                  </div>

                  {/* Period tabs */}
                  <div className="nav nav-tabs-cosmic kit-tabs mb-4 d-flex gap-0" role="tablist">
                    {periods.map(({ id, label, icon }) => (
                      <button
                        key={id}
                        type="button"
                        role="tab"
                        id={`tab-${id}`}
                        aria-selected={period === id}
                        aria-controls="horoscope-panel"
                        className={`nav-link ${period === id ? 'active' : ''}`}
                        onClick={() => { setPeriod(id); track('kit_tab', id) }}
                      >
                        <i className={`fas ${icon} me-2`} style={{ fontSize: '0.8rem' }} aria-hidden="true" />
                        {label}
                      </button>
                    ))}
                  </div>

                  <div role="tabpanel" id="horoscope-panel" aria-labelledby={`tab-${period}`}>
                    {period === 'daily' && (
                      <>
                        {/* Today's luck, the Moon line and the do's and don'ts first; then the reading. */}
                        <div className="cosmic-card p-3 p-md-4 mb-4">
                          <DayBlock day={day} />
                          <p className="kit-note mt-3 mb-0">{k('dayChanges')}</p>
                        </div>
                        <HoroscopeCard horoscope={horoscope.daily} period="daily" stoneOnly />
                      </>
                    )}
                    {period === 'weekly' && <HoroscopeCard horoscope={horoscope} period="weekly" />}
                    {period === 'monthly' && (
                      <>
                        <HoroscopeCard horoscope={horoscope} period="monthly" />
                        <div className="cosmic-card p-3 p-md-4 mt-4">
                          <h3 className="kit-sub">{k('monthFor', { month: f.month(Number(key.slice(5, 7)) - 1), sign: sign.name })}</h3>
                          <MonthBlock month={month} level={4} />
                        </div>
                      </>
                    )}
                    {period === 'yearly' && (
                      <div className="cosmic-card p-3 p-md-4">
                        <h3 className="kit-sub">{k('yearFor', { year: f.num(year.year), sign: sign.name })}</h3>
                        <YearBlock year={year} level={4} />
                        <p className="kit-note mt-3 mb-0"><i className="fas fa-circle-info me-1" aria-hidden="true" />{k('method')}</p>
                      </div>
                    )}
                  </div>
                  <p className="mt-4 mb-2">
                    <Link href={`/signs/${sign.slug}#kit`} className="kit-link">
                      <i className="fas fa-gem me-2" aria-hidden="true" />{k('fullKit', { sign: sign.name })}<span aria-hidden="true"> →</span>
                    </Link>
                  </p>
                  <ShareBar
                    variant="inline"
                    url={absoluteUrl(locale, `/signs/${sign.slug}`)}
                    title={shareT('readingText', { sign: sign.name, date: dateLabel })}
                    kit={period}
                    text={period === 'daily' ? shareText : `${shareT('readingText', { sign: sign.name, date: dateLabel })}: ${horoscope.daily.general}`}
                  />
                </>
              )}
            </div>
          </div>
        </div>
      </section>
    </>
  )
}
