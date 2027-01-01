import ZodiacFinder from '@/components/ZodiacFinder'
import ZodiacCard from '@/components/ZodiacCard'
import ZodiacWheel from '@/components/ZodiacWheel'
import StarField from '@/components/StarField'
import { getTranslations, setRequestLocale } from 'next-intl/server'
import { Link } from '@/i18n/navigation'
import { getAllSigns } from '@/lib/zodiacData'
import { buildMetadata, pageGraph, absoluteUrl } from '@/lib/seo'
import JsonLd from '@/components/JsonLd'
import ShareBar from '@/components/ShareBar'
import Icon3D from '@/components/Icon3D'
import { HomePill, HomeToday } from '@/components/kit/MySignHome'
import MySignScript from '@/components/kit/MySignScript'
import RouteMessages from '@/components/RouteMessages'
import NewYearWish from '@/components/NewYearWish'
import { newYearActive } from '@/lib/newYear'
import { expireAtMidnight } from '@/lib/dayExpiry'

// Fully static otherwise; renewed daily so the date-bound New Year wish (lib/newYear.js)
// leaves with its window without a deploy. Rendered once a day:
// expires at midnight, India time (lib/dayExpiry.js).
export const revalidate = 86400

export async function generateMetadata({ params }) {
  const { locale } = await params
  const t = await getTranslations({ locale, namespace: 'meta' })
  return buildMetadata({ locale, title: t('homeTitle'), absoluteTitle: true, description: t('homeDescription'), page: 'home' })
}

export default async function HomePage({ params }) {
  const { locale } = await params
  setRequestLocale(locale)
  await expireAtMidnight()
  const t = await getTranslations('home')
  const meta = await getTranslations('meta')
  const nav = await getTranslations('nav')
  const terms = await getTranslations('terms')
  const finder = await getTranslations('finder')
  const signs = getAllSigns(locale)
  const graph = pageGraph({
    locale, page: 'home', title: meta('homeTitle'), description: meta('homeDescription'),
    crumbs: [{ name: nav('home'), path: '' }],
  })

  const features = [
    {
      icon: 'fa-moon',
      title: t('featureHoroscope'),
      description: t('featureHoroscopeText'),
      href: '/horoscope',
    },
    {
      icon: 'fa-heart',
      title: t('featureCompatibility'),
      description: t('featureCompatibilityText'),
      href: '/compatibility',
    },
    {
      icon: 'fa-star',
      title: t('featureProfiles'),
      description: t('featureProfilesText'),
      href: '/signs',
    },
    {
      icon: 'fa-globe',
      title: t('featureSystems'),
      description: t('featureSystemsText'),
      href: '/#finder',
    },
  ]

  return (
    <RouteMessages locale={locale} route="">
      <JsonLd data={graph} />
      {/* The home HTML is large, so Chrome can paint before the whole hero has been
          parsed: a half-built hero is centred lower, then jumps up (a layout shift).
          Hold the first paint until the section after the hero has been parsed. React
          hoists this into <head>; browsers without rel="expect" ignore it. */}
      <link rel="expect" href="#teaser-title" blocking="render" />
      {/* ── Hero ──────────────────────────────────────────── */}
      <section className="hero-section hero-home" id="finder" aria-labelledby="home-title">
        <StarField density="dense" />
        <div className="container hero-home-inner">
          <div className="row align-items-center g-4 gx-lg-5">
            <div className="col-lg-6 hero-content animate-fade-in-up">
              {/* 1–10 January 2027 (India time). It stands in for the badge below while shown. */}
              {newYearActive() && (
                <NewYearWish
                  title={t.rich('nyTitle', { y: (c) => <span className="shimmer-text">{c}</span> })}
                  text={t('nyText')} cta={t('nyCta')} close={t('nyClose')}
                />
              )}
              <HomePill names={Object.fromEntries(signs.map((s) => [s.slug, s.name]))}>
                <span className="badge-gold hero-badge">
                  <i className="fas fa-star me-1" aria-hidden="true" />
                  {t('badge')}
                </span>
              </HomePill>
              <h1 className="hero-title" id="home-title">
                {t('heroTitleStart')}{' '}
                <span className="shimmer-text">{t('heroTitleHighlight')}</span>{' '}
                {t('heroTitleEnd')}
              </h1>
              {/* A returning visitor's "Today for {sign}" card leads the hero; its height is
                  reserved before paint (MySignScript sets html[data-mysign]), so nothing moves. */}
              <MySignScript />
              <div className="kit-home-slot">
                <HomeToday signs={signs.map((s) => ({ slug: s.slug, name: s.name, image: s.image }))} />
              </div>
              <p className="hero-subtitle">
                {t('heroSubtitle')}
              </p>
              <ZodiacFinder traits={Object.fromEntries(signs.map((s) => [s.slug, s.traits.positive.slice(0, 3)]))} />
            </div>

            <div className="col-lg-6 hero-wheel-col">
              <ZodiacWheel
                locale={locale}
                signs={signs.map((s) => ({ slug: s.slug, name: s.name, dates: s.dates.tropical, element: s.element }))}
                sunIn={signs.map((s) => t('sunIn', { sign: s.name }))}
                moonIn={signs.map((s) => t('moonIn', { sign: s.name }))}
                labels={{
                  sky: t('skyToday'), wheel: t('wheelLabel'), sunHere: t('wheelSunHere'), moonHere: t('wheelMoonHere'),
                  explore: t('wheelExplore'), sun: t('wheelSun'), moon: t('wheelMoon'), hint: t('wheelHint'), system: t('wheelSystem'),
                  elements: Object.fromEntries(['Fire', 'Earth', 'Air', 'Water'].map((e) => [e, terms(`elements.${e}`)])),
                  reading: finder('loading'), yourSign: t('wheelYourSign'), readProfile: t('wheelReadProfile'), tryAnother: t('wheelTryAnother'),
                  horoscope: t('wheelHoroscope'), tropicalNote: t('wheelTropicalNote'),
                }}
              />
            </div>
          </div>
        </div>

        {/* Wave separator */}
        <div className="wave-sep">
          <svg viewBox="0 0 1440 60" preserveAspectRatio="none">
            <path d="M0,30 C360,60 1080,0 1440,30 L1440,60 L0,60 Z" />
          </svg>
        </div>
      </section>

      {/* ── Daily cosmic ritual teaser ───────────────────────────── */}
      <section className="section-dark pt-5" aria-labelledby="teaser-title">
        <div className="container">
          <div className="glass today-teaser">
            <div className="icon-cluster d-flex gap-2" aria-hidden="true">
              {['moon', 'palette', 'om', 'trophy'].map((n) => <Icon3D key={n} name={n} size={60} />)}
            </div>
            <div>
              <span className="badge-gold mb-2 d-inline-block">{t('teaserBadge')}</span>
              <h2 id="teaser-title" className="section-title mb-2 text-align-inherit">{t('teaserTitle')}</h2>
              <p className="muted mb-3">{t('teaserText')}</p>
              <Link href="/today" className="btn btn-outline-cosmic px-4">
                <i className="fas fa-circle-check me-2" aria-hidden="true" />{t('teaserCta')}
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* ── All Signs Grid ─────────────────────────────────── */}
      <section className="section-dark py-5" id="all-signs" aria-labelledby="all-signs-title">
        <div className="container">
          <div className="text-center mb-5">
            <h2 className="section-title" id="all-signs-title">
              {t('signsTitleStart')} <span className="shimmer-text">{t('signsTitleHighlight')}</span>
            </h2>
            <div className="section-divider" />
            <p className="text-muted-cosmic mw-500 m-0 mx-auto">
              {t('signsSubtitle')}
            </p>
          </div>

          <ul className="row row-cols-2 row-cols-sm-3 row-cols-md-4 row-cols-lg-6 g-3 list-unstyled">
            {signs.map((sign) => (
              <li className="col" key={sign.slug}>
                <ZodiacCard sign={sign} />
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* ── Features ───────────────────────────────────────── */}
      <section className="section-accent py-5" aria-labelledby="explore-title">
        <div className="container">
          <div className="text-center mb-5">
            <h2 className="section-title" id="explore-title">
              {t('exploreTitleStart')} <span className="gradient-text">{t('exploreTitleHighlight')}</span>
            </h2>
            <div className="section-divider" />
          </div>

          <div className="row g-4">
            {features.map(({ icon, title, description, href }) => (
              <div className="col-md-6 col-lg-3" key={title}>
                <Link href={href} className="text-decoration-none d-block h-100">
                  <div className="cosmic-card feature-card p-4 h-100 text-center">
                    <div className="feature-icon mb-3 mx-auto">
                      <i className={`fas ${icon}`} aria-hidden="true" />
                    </div>
                    <h3 className="feature-title">{title}</h3>
                    <p className="feature-text">{description}</p>
                  </div>
                </Link>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── CTA Banner ──────────────────────────────────────── */}
      <section className="py-5 section-gradient" aria-labelledby="cta-title">
        <div className="container">
          <div
            className="text-center p-5 rounded-4 cta-panel"
          >
            <div className="emoji-xl mb-3">🌟</div>
            <h2 id="cta-title" className="cta-panel-title">
              {t('ctaTitleStart')} <span className="shimmer-text">{t('ctaTitleHighlight')}</span>
            </h2>
            <p className="lead-muted mw-480">
              {t('ctaText')}
            </p>
            <div className="d-flex gap-3 justify-content-center flex-wrap">
              <Link href="/horoscope" className="btn btn-cosmic px-4">
                <i className="fas fa-moon me-2" aria-hidden="true" />
                {t('ctaHoroscope')}
              </Link>
              <Link href="/compatibility" className="btn btn-outline-cosmic px-4">
                <i className="fas fa-heart me-2" aria-hidden="true" />
                {t('ctaCompatibility')}
              </Link>
            </div>
          </div>
        </div>
      </section>

      <ShareBar url={absoluteUrl(locale)} title={meta('homeTitle')} />
    </RouteMessages>
  )
}
