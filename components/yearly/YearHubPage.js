// The yearly hub (Western /horoscope/<year>, Vedic /rashifal/<year>), docs/YEARLY_2027.md "Hub":
//   1. the calculator: the home hero's date row and wheel, reused (components/ZodiacFinder.js,
//      components/ZodiacWheel.js): the same spin, then the sign's 2027 card (YearReveal);
//   2. the twelve signs as crawlable cards (the fallback for people who know their sign);
//   3. intro, the year's sky for everyone, FAQ, method note, share.
// Server component; static (SSG). The client islands are the form, the wheel's centre and
// the result card, whose 24 cards (both systems) are computed here at build time.
import { Link } from '@/i18n/navigation'
import { getTranslations } from 'next-intl/server'
import StarField from '@/components/StarField'
import Breadcrumbs from '@/components/Breadcrumbs'
import JsonLd from '@/components/JsonLd'
import ShareBar from '@/components/ShareBar'
import ZodiacFinder from '@/components/ZodiacFinder'
import ZodiacWheel from '@/components/ZodiacWheel'
import { getAllSigns } from '@/lib/zodiacData'
import { pageGraph, absoluteUrl, itemList } from '@/lib/seo'
import { siteUrl } from '@/lib/site'
import { fill, signVars } from '@/lib/yearly/compose'
import { hubModel, hubPath, signPath, ogPath } from '@/lib/yearly/pages'
import { otherSystem, CURRENT } from '@/lib/yearly/years'
import EnergyStrip from './EnergyStrip'
import YearReveal, { YearWheelFoot } from './YearReveal'
import { NewerYear } from './YearSignPage'

const ZODIAC = { western: 'tropical', vedic: 'sidereal' }

export default async function YearHubPage({ locale, system, year }) {
  const { cards, sky, t, fmt, ready } = hubModel(locale, system, year)
  const nav = await getTranslations('nav')
  const home = await getTranslations('home')
  const terms = await getTranslations('terms')
  const finder = await getTranslations('finder')
  const path = hubPath(system, year)
  const v = { year: fmt.year }
  const title = fill(t.meta.hubTitle[system], v) || `${year}`
  const crumbs = [{ name: nav('home'), path: '' }, { name: nav('horoscope'), path: '/horoscope' }, { name: fill(t.ui.crumbHub[system], v) || `${year}`, path }]
  const mine = cards[system]
  const other = otherSystem(system)
  const graph = pageGraph({
    locale, path, page: 'yearly', pageType: 'CollectionPage', title, description: fill(t.meta.hubDescription[system], v), crumbs,
    image: `${siteUrl}${ogPath(system, year)}`,
    mainEntity: itemList(locale, mine.map((c) => ({ name: fill(t.ui.crumbSign[system], signVars(t, system, c.slug, fmt)), path: signPath(system, c.slug, year) }))),
  })
  graph['@graph'].push({
    '@type': 'FAQPage', '@id': `${absoluteUrl(locale, path)}#faq`, inLanguage: locale,
    mainEntity: t.hub[system].faq.map(([q, a]) => ({ '@type': 'Question', name: fill(q, v), acceptedAnswer: { '@type': 'Answer', text: fill(a, v) } })),
  })
  const months = Array.from({ length: 12 }, (_, m) => fmt.month(m))
  const monthLabels = Array.from({ length: 12 }, (_, m) => fmt.label(m))
  // Read aloud after each month of an energy strip ('3 of 5'), by value (1-5).
  const energyValues = [0, 1, 2, 3, 4, 5].map((n) => fill(t.ui.energyValue, { n: fmt.num(n) }))
  const signs = getAllSigns(locale)

  // The result card of every sign in both systems (the toggle switches between them).
  const slim = (sys) => cards[sys].map((c) => {
    const o = otherSystem(sys)
    return {
      slug: c.slug, name: c.name, headline: c.headline, summary: c.summary, best: c.best, pace: c.pace, energy: c.energy,
      bestText: c.bestText, paceText: c.paceText,
      // The card adds its own arrow.
      read: fill(t.ui.readFull, signVars(t, sys, c.slug, fmt)).replace(/\s*→\s*$/, ''), href: signPath(sys, c.slug, year),
      other: { text: fill(t.ui.switchTo[o], { ...signVars(t, o, c.slug, fmt), alias: c.name }), href: signPath(o, c.slug, year) },
    }
  })
  const revealCards = { western: slim('western'), vedic: slim('vedic') }

  return (
    <>
      <JsonLd data={graph} />
      {year < CURRENT && <NewerYear t={t} system={system} year={CURRENT} locale={locale} />}
      <section className="hero-section hero-home hero-year" id="finder" aria-labelledby="ye-h1">
        <StarField density="dense" />
        <div className="container hero-home-inner">
          <Breadcrumbs crumbs={crumbs} />
          <div className="ye-hero">
            <div className="ye-hero-text hero-content">
              <p className="eyebrow ye-eyebrow"><i className={`fas ${system === 'vedic' ? 'fa-moon' : 'fa-sun'} me-2`} aria-hidden="true" />{t.ui.hubEyebrow[system]}</p>
              <h1 className="hero-title" id="ye-h1">{fill(t.ui.hubH1[system], v) || `⟨ui.hubH1.${system}⟩`}</h1>
              <p className="ye-lead">{fill(t.ui.hubLead[system], v)}</p>
              {!ready && <p className="kit-note" role="note">{t.ui.draft}</p>}
              <ZodiacFinder defaultSystem={ZODIAC[system]} event="yearly_reveal" />
              <p className="ye-switch">
                <Link href={hubPath(other, year)} prefetch={false}>
                  <i className={`fas ${other === 'vedic' ? 'fa-moon' : 'fa-sun'} me-2`} aria-hidden="true" />
                  {fill(t.ui.otherSystem, { system: t.names.system[other], year: fmt.year })}
                </Link>
              </p>
            </div>
            <div className="ye-hero-wheel hero-wheel-col">
              <ZodiacWheel
                locale={locale}
                signs={signs.map((s, i) => ({
                  slug: s.slug, name: mine[i].name, dates: s.dates[ZODIAC[system]], element: s.element,
                  // Short: it sits in the wheel's centre, under the sign's name; in the names of
                  // the reveal's system (the toggle can show the other system's answer).
                  read: {
                    tropical: fill(t.ui.crumbSign.western, signVars(t, 'western', s.slug, fmt)),
                    sidereal: fill(t.ui.crumbSign.vedic, signVars(t, 'vedic', s.slug, fmt)),
                  },
                }))}
                // The Vedic hub's wedges are rashis: today's Sun and Moon are placed sidereally there.
                sidereal={system === 'vedic'}
                sunIn={signs.map((s, i) => home('sunIn', { sign: mine[i].name }))}
                moonIn={signs.map((s, i) => home('moonIn', { sign: mine[i].name }))}
                hrefBase={`${path}/`}
                openBase={{ tropical: `${hubPath('western', year)}/`, sidereal: `${hubPath('vedic', year)}/` }}
                openEvent="yearly_open"
                labels={{
                  sky: home('skyToday'), wheel: home('wheelLabel'), sunHere: home('wheelSunHere'), moonHere: home('wheelMoonHere'),
                  explore: home('wheelExplore'), sun: home('wheelSun'), moon: home('wheelMoon'), hint: home('wheelHint'), system: system === 'vedic' ? t.ui.wheelSidereal : home('wheelSystem'),
                  elements: Object.fromEntries(['Fire', 'Earth', 'Air', 'Water'].map((e) => [e, terms(`elements.${e}`)])),
                  reading: finder('loading'), yourSign: home('wheelYourSign'), readProfile: home('wheelReadProfile'), tryAnother: home('wheelTryAnother'),
                  horoscope: home('wheelHoroscope'), tropicalNote: home('wheelTropicalNote'),
                }}
                caption={<YearWheelFoot again={home('wheelTryAnother')} see={fill(t.ui.resultEyebrow, v)} />}
              />
            </div>
            <div className="ye-hero-result">
              <YearReveal
                cards={revealCards}
                months={months}
                monthLabels={monthLabels}
                labels={{
                  eyebrow: fill(t.ui.resultEyebrow, v), best: t.ui.best, pace: t.ui.pace, energy: t.ui.energy, energyHint: t.ui.energyHint,
                  again: home('wheelTryAnother'),
                  moonNote: t.ui.moonSignNote, moonLink: t.ui.moonSignLink, ready: fill(t.ui.resultReady, v), pick: t.ui.pickSign,
                }}
                energyValues={energyValues}
                chips={mine.map((c, i) => ({ slug: c.slug, name: c.name, href: signPath(system, c.slug, year), img: signs[i].image }))}
              />
            </div>
          </div>
        </div>
        <div className="wave-sep">
          <svg viewBox="0 0 1440 60" preserveAspectRatio="none" aria-hidden="true">
            <path d="M0,30 C360,60 1080,0 1440,30 L1440,60 L0,60 Z" />
          </svg>
        </div>
      </section>

      <div className="section-dark py-5">
        <div className="container mw-1100">
          <section aria-labelledby="ye-grid" className="mb-5">
            <h2 id="ye-grid" className="section-title ye-h2">{fill(t.ui.gridTitle[system], v)}</h2>
            <p className="text-muted-cosmic">{fill(t.ui.gridLead, v)}</p>
            <ul className="row g-3 list-unstyled ye-grid">
              {mine.map((c, i) => (
                <li key={c.slug} className="col-sm-6 col-lg-4" id={`card-${c.slug}`}>
                  <div className="cosmic-card ye-card h-100">
                    <div className="ye-card-head">
                      <img src={signs[i].image} alt="" width="44" height="44" loading="lazy" decoding="async" className="ye-card-img" />
                      <h3 className="ye-card-title">
                        <Link href={signPath(system, c.slug, year)} prefetch={false} className="stretched-link">{fill(t.ui.crumbSign[system], signVars(t, system, c.slug, fmt))}</Link>
                      </h3>
                    </div>
                    <p className="ye-card-headline">{c.headline}</p>
                    <p className="ye-card-best"><i className="fas fa-star me-1" aria-hidden="true" /><span className="visually-hidden">{t.ui.best}: </span>{c.bestText}</p>
                    <EnergyStrip energy={c.energy} months={months} labels={monthLabels} best={c.best} pace={c.pace} label={`${t.ui.energy}: ${c.name}`} values={energyValues} />
                  </div>
                </li>
              ))}
            </ul>
          </section>

          <div className="row g-4 g-lg-5">
            <div className="col-lg-7">
              <section aria-label={fill(t.ui.hubH1[system], v)} className="prose-cosmic mb-4">
                {t.hub[system].intro.map((x, i) => <p key={i}>{fill(x, v)}</p>)}
              </section>
              <section aria-labelledby="ye-skyh" className="prose-cosmic mb-4">
                <h2 id="ye-skyh" className="ye-h2">{fill(t.ui.skyTitle, v)}</h2>
                {t.hub[system].sky.map((x, i) => <p key={i}>{fill(x, v)}</p>)}
              </section>
            </div>
            <div className="col-lg-5">
              <section className="cosmic-card p-3 p-md-4 mb-4" aria-labelledby="ye-skylist">
                <h2 id="ye-skylist" className="kit-sub">{fill(t.ui.keyDates, v)}</h2>
                <ol className="ye-dates">
                  {sky.map((r, i) => <li key={i}><time dateTime={r.date}>{r.text}</time></li>)}
                </ol>
              </section>
            </div>
          </div>

          <section aria-labelledby="ye-faq" className="prose-cosmic mw-900" id="faq">
            <h2 id="ye-faq" className="ye-h2">{t.ui.faq}</h2>
            {t.hub[system].faq.map(([q, a], i) => <details key={i} className="faq-item"><summary>{fill(q, v)}</summary><p>{fill(a, v)}</p></details>)}
          </section>
          <p className="kit-note mt-4 mw-900">{fill(t.ui.method[system], v)}</p>
          <p className="kit-note mw-900">{t.ui.disclaimer}</p>
        </div>
      </div>
      <ShareBar url={absoluteUrl(locale, path)} title={title} />
    </>
  )
}
