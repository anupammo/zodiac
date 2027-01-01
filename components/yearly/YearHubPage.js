// The yearly hub (Western /horoscope/<year>, Vedic /rashifal/<year>): the calculator (date
// of birth → the same spin as the home hero → the sign's summary card), the twelve signs
// as crawlable links with their summary, the year's sky, FAQs. Server component.
// SKELETON (y-design): the calculator island is the builder's (docs/YEARLY_2027.md
// "Calculator"); the grid, sky list and FAQ below are the final structure.
import { Link } from '@/i18n/navigation'
import { getTranslations } from 'next-intl/server'
import PageHeader from '@/components/PageHeader'
import JsonLd from '@/components/JsonLd'
import ShareBar from '@/components/ShareBar'
import { pageGraph, absoluteUrl, itemList } from '@/lib/seo'
import { siteUrl } from '@/lib/site'
import { fill } from '@/lib/yearly/compose'
import { hubModel, hubPath, signPath, ogPath } from '@/lib/yearly/pages'
import { otherSystem } from '@/lib/yearly/years'
import EnergyStrip from './EnergyStrip'

export default async function YearHubPage({ locale, system, year }) {
  const { cards, sky, t, fmt, ready } = hubModel(locale, system, year)
  const nav = await getTranslations('nav')
  const path = hubPath(system, year)
  const v = { year: fmt.year }
  const title = fill(t.meta.hubTitle[system], v) || `${year}`
  const crumbs = [{ name: nav('home'), path: '' }, { name: nav('horoscope'), path: '/horoscope' }, { name: fill(t.ui.crumbHub[system], v) || `${year}`, path }]
  const mine = cards[system]
  const graph = pageGraph({
    locale, path, page: 'yearly', pageType: 'CollectionPage', title, description: fill(t.meta.hubDescription[system], v), crumbs,
    image: `${siteUrl}${ogPath(system, year)}`,
    mainEntity: itemList(locale, mine.map((c) => ({ name: fill(t.ui.crumbSign[system], { sign: c.name, year: fmt.year }), path: signPath(system, c.slug, year) }))),
  })
  graph['@graph'].push({
    '@type': 'FAQPage', '@id': `${absoluteUrl(locale, path)}#faq`, inLanguage: locale,
    mainEntity: t.hub[system].faq.map(([q, a]) => ({ '@type': 'Question', name: fill(q, v), acceptedAnswer: { '@type': 'Answer', text: fill(a, v) } })),
  })
  const months = Array.from({ length: 12 }, (_, m) => fmt.month(m))
  const other = otherSystem(system)

  return (
    <>
      <JsonLd data={graph} />
      <PageHeader crumbs={crumbs} eyebrow={t.ui.hubEyebrow[system]} eyebrowIcon="fa-calendar-days" title={fill(t.ui.hubH1[system], v)} subtitle={fill(t.ui.hubLead[system], v)} width={1000} />
      <div className="section-dark py-4">
        <div className="container mw-1000">
          {!ready && <p className="kit-note" role="note">{t.ui.draft || 'Draft: texts are being written.'}</p>}
          {/* Calculator island goes here: ZodiacFinder (defaultSystem) + ZodiacWheel + YearReveal(cards). */}
          <p><Link href={hubPath(other, year)} prefetch={false}>{fill(t.ui.otherSystem, { system: t.names.system[other], year: fmt.year })}</Link></p>

          <section aria-labelledby="ye-grid" className="mb-4">
            <h2 id="ye-grid">{fill(t.ui.gridTitle[system], v)}</h2>
            <p>{fill(t.ui.gridLead, v)}</p>
            <ul className="row g-3 list-unstyled">
              {mine.map((c) => (
                <li key={c.slug} className="col-md-6 col-lg-4" id={`card-${c.slug}`}>
                  <div className="cosmic-card p-3 h-100">
                    <h3 className="h5"><Link href={signPath(system, c.slug, year)} prefetch={false}>{fill(t.ui.crumbSign[system], { sign: c.name, year: fmt.year })}</Link></h3>
                    <p className="mb-2">{c.headline}</p>
                    <p className="fact-label mb-2">{t.ui.best}: {c.bestText}</p>
                    <EnergyStrip energy={c.energy} months={months} best={c.best} pace={c.pace} label={t.ui.energy} />
                  </div>
                </li>
              ))}
            </ul>
          </section>

          <section aria-labelledby="ye-intro" className="prose-cosmic mb-4">
            {t.hub[system].intro.map((x, i) => <p key={i}>{fill(x, v)}</p>)}
          </section>

          <section aria-labelledby="ye-skyh" className="mb-4">
            <h2 id="ye-skyh">{fill(t.ui.skyTitle, v)}</h2>
            {t.hub[system].sky.map((x, i) => <p key={i}>{fill(x, v)}</p>)}
            <ul>{sky.map((r, i) => <li key={i}>{r.text}</li>)}</ul>
          </section>

          <section aria-labelledby="ye-faq" className="prose-cosmic">
            <h2 id="ye-faq">{t.ui.faq}</h2>
            {t.hub[system].faq.map(([q, a], i) => <details key={i} className="faq-item"><summary>{fill(q, v)}</summary><p>{fill(a, v)}</p></details>)}
          </section>
          <p className="kit-note mt-4">{fill(t.ui.method[system], v)}</p>
        </div>
      </div>
      <ShareBar url={absoluteUrl(locale, path)} title={title} />
    </>
  )
}
