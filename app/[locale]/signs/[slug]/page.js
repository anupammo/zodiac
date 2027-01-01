import { notFound } from 'next/navigation'
import { getTranslations, setRequestLocale } from 'next-intl/server'
import { Link } from '@/i18n/navigation'
import { getAllSlugs, getSignBySlug, getAllSigns } from '@/lib/zodiacData'
import { getDailyHoroscope } from '@/lib/dailyHoroscope'
import { buildMetadata, pageGraph, pageDates, absoluteUrl } from '@/lib/seo'
import { siteUrl } from '@/lib/site'
import Breadcrumbs from '@/components/Breadcrumbs'
import SignGlyph, { ElementIcon } from '@/components/SignGlyph'
import PageDates from '@/components/PageDates'
import JsonLd from '@/components/JsonLd'
import ShareBar from '@/components/ShareBar'
import { NavMeta } from '@/components/PageChrome'

const ogImage = (slug) => `${siteUrl}/og/${slug}.png`
import StarField from '@/components/StarField'
import ZodiacCard from '@/components/ZodiacCard'
import LuckyKit from '@/components/kit/LuckyKit'
import Matches from '@/components/kit/Matches'
import MySignButton from '@/components/kit/MySignButton'
import SignReminder from '@/components/kit/SignReminder'
import { DayBlock, MonthBlock, YearBlock } from '@/components/kit/Periods'
import { kitFmt } from '@/components/kit/fmt'
import { signKit } from '@/lib/kit/rules'
import { composeDay, composeMonth, composeYear } from '@/lib/kit/compose'
import { poolsFor } from '@/lib/kit/pools'
import { factsAround, siteDayKey } from '@/lib/kit/sky'
import { noonOf, yearShown } from '@/lib/siteDay'
import DayFresh from '@/components/kit/DayFresh'
import WhatsAppFollow from '@/components/WhatsAppFollow'
import { signPath, isYear, yearLabel } from '@/lib/yearly/years'
import SkyLinks from '@/components/sky/SkyLinks'
import { expireAtMidnight } from '@/lib/dayExpiry'

// "Today for {sign}", the month and the year follow the calendar (India time).
// Rendered once a day:
// expires at midnight, India time (lib/dayExpiry.js).
export const revalidate = 86400

// Only the twelve signs: /signs/anything-else is a 404 before rendering (see app/[locale]/layout.js).
export const dynamicParams = false

export async function generateStaticParams() {
  return getAllSlugs().map((slug) => ({ slug }))
}

export async function generateMetadata({ params }) {
  const { slug, locale } = await params
  const t = await getTranslations({ locale, namespace: 'meta' })
  const sign = getSignBySlug(slug, locale)
  if (!sign) return { title: t('notFoundTitle') }
  return buildMetadata({
    locale, path: `/signs/${slug}`, page: 'sign', type: 'article',
    title: t('signTitle', { name: sign.name }),
    description: t('signDescription', { name: sign.name, dates: sign.dates.tropical }),
    image: ogImage(slug), imageAlt: sign.name,
  })
}

export default async function SignPage({ params }) {
  const { slug, locale } = await params
  setRequestLocale(locale)
  await expireAtMidnight()
  const sign = getSignBySlug(slug, locale)
  // Unreachable while dynamicParams is false and the middleware screens slugs; a guard.
  if (!sign) notFound()
  const t = await getTranslations('sign')
  const yl = await getTranslations('yearly')
  const terms = await getTranslations('terms')
  const nav = await getTranslations('nav')
  const meta = await getTranslations('meta')
  const path = `/signs/${slug}`
  const title = meta('signTitle', { name: sign.name })
  const description = meta('signDescription', { name: sign.name, dates: sign.dates.tropical })
  const crumbs = [{ name: nav('home'), path: '' }, { name: nav('signs'), path: '/signs' }, { name: sign.name, path }]
  const graph = pageGraph({
    locale, path, page: 'sign', title, description, crumbs, image: ogImage(slug),
    article: { articleSection: nav('signs'), about: { '@type': 'Thing', name: sign.name } },
  })
  const dates = pageDates('sign', locale)

  const k = await getTranslations('kit')
  const c = await getTranslations('cosmic')
  // The site day (India time), as the WhatsApp daily post; the section prints its date.
  const today = siteDayKey()
  const f = kitFmt(locale)
  const facts = factsAround(today)
  const pools = poolsFor(locale)
  const kit = signKit(slug)
  const day = composeDay(slug, today, pools, facts, f.date)
  const month = composeMonth(slug, today.slice(0, 7), pools, facts, f.date)
  // From 1 December the year section looks ahead to the coming year.
  const year = composeYear(slug, yearShown(today), pools, facts, today, f.date)
  const horoscope = getDailyHoroscope(slug, noonOf(today), locale)
  const allSigns = getAllSigns(locale)
  const idx = allSigns.findIndex((s) => s.slug === slug)
  const otherSigns = Array.from({ length: 6 }, (_, i) => allSigns[(idx + 1 + i) % allSigns.length])
  const element = terms(`elements.${sign.element}`)
  const planet = terms(`planets.${sign.planet}`)
  const quality = terms(`qualities.${sign.quality}`)
  const shareText = k('shareToday', { sign: sign.name, color: c(`colors.${day.luck.color}`), number: f.num(day.luck.number), do: day.do[0].text })
  const jump = [['today', k('navToday')], ['kit', k('navKit')], ['matches', k('navMatches')], ['month', k('navMonth')], ['year', k('navYear')]]

  const stats = [
    { icon: 'fa-circle-dot', label: t('rulingPlanet'), value: planet },
    { icon: 'fa-layer-group', label: t('element'), value: <><ElementIcon element={sign.element} className="me-1" />{element}</> },
    { icon: 'fa-shapes', label: t('quality'), value: quality },
    { icon: 'fa-gem', label: k('gemstone'), value: c(`stones.${kit.best.stone}`) },
    { icon: 'fa-calendar', label: t('dates'), value: sign.dates.tropical },
    { icon: 'fa-dice', label: t('luckyDay'), value: f.weekday(kit.best.day) },
  ]

  return (
    <article>
      <JsonLd data={graph} />
      <NavMeta title={sign.name} back={{ href: '/signs', label: nav('signs') }} />
      {/* Hero */}
      <header
        className="page-header page-header-article sign-hero"
        style={{ '--sign-tint': `${sign.color}33` }}
      >
        <StarField density="dense" />
        <div className="container">
          <div className="row align-items-center g-4">
            <div className="col-lg-7">
              <Breadcrumbs crumbs={crumbs} />

              <div className="d-flex align-items-center gap-3 mb-3">
                <SignGlyph sign={sign} size={88} className="glyph-glow-lg" />
                <div>
                  <h1 className="sign-hero-title">
                    {sign.name}
                  </h1>
                  <p className="sign-hero-sub">
                    {sign.symbol} · {sign.dates.tropical}
                  </p>
                </div>
              </div>

              <p className="sign-hero-desc">
                {sign.description}
              </p>

              <div className="d-flex flex-wrap gap-2">
                <span className={`element-badge element-${sign.element.toLowerCase()}`}>
                  <ElementIcon element={sign.element} className="me-1" />{element}
                </span>
                <span className="badge-gold">
                  <i className="fas fa-circle-dot me-1 icon-xs" aria-hidden="true" />
                  {planet}
                </span>
                <span className="badge-cosmic">{quality}</span>
              </div>
              <PageDates dates={dates} />
            </div>

            <div className="col-lg-5">
              <div className="cosmic-card p-4">
                <h2 className="eyebrow mb-3">
                  {t('overview')}
                </h2>
                <dl className="mb-0 sign-facts">
                  {stats.map(({ icon, label, value }) => (
                    <div key={label} className="sign-fact">
                      <i className={`fas ${icon} mb-1 d-block sign-fact-icon`} aria-hidden="true" />
                      <dt className="fact-label">{label}</dt>
                      <dd className="sign-fact-value">{value}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <div className="section-dark py-5">
        <div className="container">
          <div className="row g-5">
            <div className="col-lg-8">

              {/* Jump links to the daily, kit, matches, month and year sections. */}
              <nav className="kit-jump mb-4" aria-label={k('jumpTo')}>
                <ul>
                  {jump.map(([id, label]) => <li key={id}><a href={`#${id}`}>{label}</a></li>)}
                </ul>
              </nav>

              {/* Today for {sign}: the daily reason to come back */}
              <section className="mb-5" aria-labelledby="today">
                <div className="d-flex flex-wrap align-items-baseline justify-content-between gap-2">
                  <h2 id="today" className="sec-h2">
                    <i className="fas fa-sun me-2 text-gold" aria-hidden="true" />
                    {k('todayFor', { sign: sign.name })}
                  </h2>
                  <time dateTime={today} className="kit-date">{f.longDate(today)}</time>
                </div>
                <p className="kit-note mb-0">{k('dayChanges')}</p>
                <DayFresh dayKey={today} href={`/horoscope?sign=${slug}`} />
                <div className="section-divider divider-start" />
                <div className="cosmic-card p-3 p-md-4">
                  {horoscope && <p className="kit-reading">{horoscope.daily.general}</p>}
                  <DayBlock day={day} />
                  <div className="kit-actions">
                    <Link href={`/horoscope?sign=${slug}`} className="btn btn-cosmic btn-sm px-4">
                      <i className="fas fa-arrow-right me-2" aria-hidden="true" />{t('fullHoroscope')}
                    </Link>
                    <MySignButton slug={slug} name={sign.name} />
                    <SignReminder slug={slug} name={sign.name} surface="sign" describedBy="kit-reminders-hint"
                      preview={{ color: c(`colors.${day.luck.color}`), number: f.num(day.luck.number), dos: day.do.map((x) => x.text) }} />
                    <WhatsAppFollow compact />
                  </div>
                  <p id="kit-reminders-hint" className="kit-note mt-2 mb-0">{k('signPush.hint', { sign: sign.name })}</p>
                  <ShareBar variant="inline" url={absoluteUrl(locale, path)} title={k('todayFor', { sign: sign.name })} text={shareText} kit="day" />
                </div>
              </section>

              {/* Traits */}
              <section className="mb-5" aria-labelledby="traits">
                <h2 id="traits" className="sec-h2">
                  <i className="fas fa-wand-magic-sparkles me-2 text-gold" aria-hidden="true" />
                  {t('traits')}
                </h2>
                <div className="section-divider divider-start" />
                <div className="row g-3">
                  <div className="col-md-6">
                    <div className="cosmic-card p-4 h-100">
                      <h3 className="trait-h3 text-good">
                        <i className="fas fa-plus-circle me-2" aria-hidden="true" />
                        {t('strengths')}
                      </h3>
                      <ul className="list-unstyled d-flex flex-column gap-2 mb-0">
                        {sign.traits.positive.map(trait => (
                          <li key={trait} className="d-flex align-items-center gap-2">
                            <span className="text-good icon-xs">✦</span>
                            <span className="text-body-cosmic">{trait}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                  <div className="col-md-6">
                    <div className="cosmic-card p-4 h-100">
                      <h3 className="trait-h3 text-love">
                        <i className="fas fa-minus-circle me-2" aria-hidden="true" />
                        {t('challenges')}
                      </h3>
                      <ul className="list-unstyled d-flex flex-column gap-2 mb-0">
                        {sign.traits.negative.map(trait => (
                          <li key={trait} className="d-flex align-items-center gap-2">
                            <span className="text-love icon-xs">✦</span>
                            <span className="text-body-cosmic">{trait}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </div>
              </section>

              <LuckyKit sign={sign} />

              <Matches sign={sign} />

              <section className="mb-5" aria-labelledby="month">
                <h2 id="month" className="sec-h2">
                  <i className="fas fa-calendar-days me-2 text-gold" aria-hidden="true" />
                  {k('monthFor', { month: f.month(Number(today.slice(5, 7)) - 1), sign: sign.name })}
                </h2>
                <div className="section-divider divider-start" />
                <div className="cosmic-card p-3 p-md-4"><MonthBlock month={month} /></div>
              </section>

              <section className="mb-5" aria-labelledby="year">
                <h2 id="year" className="sec-h2">
                  <i className="fas fa-seedling me-2 text-gold" aria-hidden="true" />
                  {k('yearFor', { year: f.num(year.year), sign: sign.name })}
                </h2>
                <div className="section-divider divider-start" />
                <div className="cosmic-card p-3 p-md-4">
                  <YearBlock year={year} />
                  {isYear(yearShown(today)) && (
                    <p className="ye-promo mt-3 mb-0"><i className="fas fa-calendar-days" aria-hidden="true" />
                      <Link href={signPath('western', slug, yearShown(today))} prefetch={false}>{yl('signLink', { year: yearLabel(locale, yearShown(today)) })} →</Link>
                    </p>
                  )}
                  <p className="kit-note mt-3 mb-0"><i className="fas fa-circle-info me-1" aria-hidden="true" />{k('method')}</p>
                </div>
                <SkyLinks day={today} id="year-sky" className="mt-3" />
              </section>

              {/* Life Sections */}
              {[
                { icon: 'fa-heart', title: t('love'), tone: 'text-love', content: sign.love },
                { icon: 'fa-briefcase', title: t('career'), tone: 'text-gold', content: sign.career },
                { icon: 'fa-heartbeat', title: t('health'), tone: 'text-good', content: sign.health },
              ].map(({ icon, title, tone, content }) => (
                <section className="mb-5" key={title} aria-labelledby={`sec-${icon}`}>
                  <h2 id={`sec-${icon}`} className="sec-h2">
                    <i className={`fas ${icon} me-2 ${tone}`} aria-hidden="true" />
                    {title}
                  </h2>
                  <div className="section-divider divider-start" />
                  <div className="cosmic-card p-4">
                    <p className="sec-body">{content}</p>
                  </div>
                </section>
              ))}
            </div>

            {/* Sidebar */}
            <aside className="col-lg-4">
              {/* CTA */}
              <div
                className="p-4 text-center rounded-4 kit-side-sticky cta-panel"
              >
                <div className="sign-cta-emoji">🔮</div>
                <h2 className="sign-cta-title">{t('findTitle')}</h2>
                <p className="sign-cta-text">
                  {t('findText', { name: sign.name })}
                </p>
                <Link href="/" className="btn btn-gold btn-sm px-4">
                  <i className="fas fa-magic me-2" aria-hidden="true" />
                  {t('checkMySign')}
                </Link>
              </div>
            </aside>
          </div>
        </div>
      </div>

      <ShareBar url={absoluteUrl(locale, path)} title={title} />

      {/* Other Signs */}
      <section className="section-accent py-5" aria-labelledby="other-signs">
        <div className="container">
          <h2 className="section-title mb-2" id="other-signs">{t('otherSigns')}</h2>
          <div className="section-divider" />
          <ul className="row row-cols-2 row-cols-sm-3 row-cols-md-4 row-cols-lg-6 g-3 mt-2 list-unstyled">
            {otherSigns.map(s => (
              <li className="col" key={s.slug}>
                <ZodiacCard sign={s} />
              </li>
            ))}
          </ul>
          <div className="text-center mt-4">
            <Link href="/signs" className="btn btn-outline-cosmic px-4">
              <i className="fas fa-th-large me-2" aria-hidden="true" />
              {t('viewAll')}
            </Link>
          </div>
        </div>
      </section>
    </article>
  )
}
