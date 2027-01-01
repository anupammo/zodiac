// A sign's yearly forecast page (Western /horoscope/<year>/<slug>, Vedic
// /rashifal/<year>/<slug>). Server component: the whole page is static HTML built from
// lib/yearly/pages.js; the only client islands are the keep-in-app buttons and the share bar.
// SKELETON (y-design): structure and data are final, styling and the CTA island are the
// page builder's (docs/YEARLY_2027.md "For the engine and pages builder").
import { Link } from '@/i18n/navigation'
import { getTranslations } from 'next-intl/server'
import PageHeader from '@/components/PageHeader'
import JsonLd from '@/components/JsonLd'
import ShareBar from '@/components/ShareBar'
import { pageGraph, absoluteUrl } from '@/lib/seo'
import { siteUrl } from '@/lib/site'
import { fill } from '@/lib/yearly/compose'
import { signModel, hubPath, signPath, ogPath } from '@/lib/yearly/pages'
import { otherSystem } from '@/lib/yearly/years'
import EnergyStrip from './EnergyStrip'

export default async function YearSignPage({ locale, system, year, slug }) {
  const { page: p, t, fmt, ready } = signModel(locale, system, year, slug)
  const nav = await getTranslations('nav')
  const path = signPath(system, slug, year)
  const v = { sign: p.name, alias: p.alias, year: fmt.year }
  const crumbs = [
    { name: nav('home'), path: '' },
    { name: nav('horoscope'), path: '/horoscope' },
    { name: fill(t.ui.crumbHub[system], v) || `${year}`, path: hubPath(system, year) },
    { name: fill(t.ui.crumbSign[system], v) || p.name, path },
  ]
  const graph = pageGraph({
    locale, path, page: 'yearly', title: p.title, description: p.description, crumbs, image: `${siteUrl}${ogPath(system, year, slug)}`,
    article: { articleSection: fill(t.ui.crumbHub[system], v), about: { '@type': 'Thing', name: p.name } },
  })
  graph['@graph'].push({
    '@type': 'FAQPage', '@id': `${absoluteUrl(locale, path)}#faq`, inLanguage: locale,
    mainEntity: p.faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })),
  })
  const months = p.months.map((m) => m.name)
  const other = otherSystem(system)

  return (
    <article className="ye-page">
      <JsonLd data={graph} />
      <PageHeader crumbs={crumbs} eyebrow={fill(t.ui.signEyebrow[system], v)} eyebrowIcon={system === 'vedic' ? 'fa-moon' : 'fa-sun'} title={p.h1} subtitle={p.headline} width={900} />
      <div className="section-dark py-4">
        <div className="container mw-900">
          {!ready && <p className="kit-note" role="note">{t.ui.draft || 'Draft: texts are being written.'}</p>}

          <section className="cosmic-card p-3 p-md-4 mb-4" aria-labelledby="ye-glance">
            <h2 id="ye-glance" className="kit-sub">{fill(t.ui.glance, v)}</h2>
            <ul className="ye-summary">{p.summary.map((s, i) => <li key={i}>{s}</li>)}</ul>
            <p className="mb-1"><strong>{t.ui.best}:</strong> {p.best.map((m) => <a key={m} href={`#${p.months[m].id}`} className="me-2">{months[m]}</a>)}</p>
            <p className="mb-3"><strong>{t.ui.pace}:</strong> {p.pace.map((m) => <a key={m} href={`#${p.months[m].id}`} className="me-2">{months[m]}</a>)}</p>
            <EnergyStrip energy={p.energy} months={months} best={p.best} pace={p.pace} label={t.ui.energy} hrefFor={(m) => `#${p.months[m].id}`} />
            <p className="kit-note mt-2 mb-0">{t.ui.energyHint}</p>
            {system === 'vedic' && <p className="kit-note mt-2 mb-0">{fill(t.ui.moonSignNote, v)} <Link href="/kundli">{t.ui.moonSignLink}</Link></p>}
            <p className="mt-2 mb-0"><Link href={signPath(other, slug, year)} prefetch={false}>{fill(t.ui.switchTo[other], { ...v, sign: p.alias })}</Link></p>
          </section>

          <section className="mb-4" aria-labelledby="ye-themes">
            <h2 id="ye-themes">{fill(t.ui.themes, v)}</h2>
            <div className="row g-3">
              {[['love', t.ui.themeLove, 'fa-heart'], ['work', t.ui.themeWork, 'fa-briefcase'], ['wellbeing', t.ui.themeWellbeing, 'fa-seedling']].map(([k, label, icon]) => (
                <div className="col-md-4" key={k}>
                  <div className="cosmic-card p-3 h-100"><h3 className="h6"><i className={`fas ${icon} me-2`} aria-hidden="true" />{label}</h3><p className="mb-0">{p.themes[k]}</p></div>
                </div>
              ))}
            </div>
          </section>

          <section className="mb-4" aria-labelledby="ye-sky">
            <h2 id="ye-sky">{fill(t.ui.yearSky, v)}</h2>
            <ul>{p.glance.map((g, i) => <li key={i}>{g.text} <span className="fact-label">· {g.range}</span></li>)}</ul>
          </section>

          <nav className="ye-jump mb-3" aria-label={t.ui.jump}>
            {p.months.map((m) => <a key={m.id} href={`#${m.id}`} className={`ye-chip ye-${m.tone}`}>{m.name}</a>)}
          </nav>
          <h2>{fill(t.ui.months, v)}</h2>
          {p.months.map((m) => (
            <section key={m.id} id={m.id} className={`ye-month ye-${m.tone} prose-cosmic`} aria-labelledby={`${m.id}-h`}>
              <h3 id={`${m.id}-h`}>{m.heading}</h3>
              <p className="ye-tone"><span className={`ye-badge ye-${m.tone}`}>{t.ui.tone[m.tone]}</span> <span className="fact-label">{t.ui.toneHint[m.tone]}</span></p>
              <p>{m.intro}</p>
              {m.paras.map((x, i) => <p key={i}>{x.text}</p>)}
              {m.events.length > 0 && <ul>{m.events.map((e, i) => <li key={i}>{e}</li>)}</ul>}
              <ul className="ye-lean list-unstyled">
                <li><strong>{t.ui.leanInto}:</strong> {m.lean}</li>
                <li><strong>{t.ui.goGently}:</strong> {m.gentle}</li>
              </ul>
              <details className="ye-facts">
                <summary>{t.ui.inTheSky}</summary>
                <ul>{m.facts.map((f, i) => <li key={i}>{f}</li>)}</ul>
              </details>
            </section>
          ))}

          <section className="mb-4" aria-labelledby="ye-dates">
            <h2 id="ye-dates">{fill(t.ui.keyDates, v)}</h2>
            <p>{fill(t.ui.keyDatesLead, v)}</p>
            <ul>{p.keyDates.map((k, i) => <li key={i}>{k.text}{k.sky && <> · <Link href={`/sky/${k.sky}`}>{t.ui.skyLink}</Link></>}</li>)}</ul>
          </section>

          {/* Keep it in the app: save the sign, install, sign in, morning reminder (builder: components/yearly/YearCta.js). */}
          <section className="cosmic-card p-3 p-md-4 mb-4" aria-labelledby="ye-cta" id="keep">
            <h2 id="ye-cta" className="kit-sub">{fill(t.ui.ctaTitle, v)}</h2>
            <p className="mb-0">{fill(t.ui.ctaLead, v)}</p>
          </section>

          <section aria-labelledby="ye-faq" className="prose-cosmic">
            <h2 id="ye-faq">{t.ui.faq}</h2>
            {p.faq.map(([q, a], i) => <details key={i} className="faq-item"><summary>{q}</summary><p>{a}</p></details>)}
          </section>
          <p className="kit-note mt-4">{fill(t.ui.method[system], v)}</p>
          <p className="kit-note">{t.ui.disclaimer}</p>
        </div>
      </div>
      <ShareBar url={absoluteUrl(locale, path)} title={p.title} text={p.shareText} />
    </article>
  )
}
