// A sign's yearly forecast page (Western /horoscope/<year>/<slug>, Vedic
// /rashifal/<year>/<slug>), docs/YEARLY_2027.md "Sign page": the short summary first, the
// details below. Server component: the whole page is static HTML built at build time from
// lib/yearly/pages.js; the only client islands are "keep it in the app" (YearCta) and the
// share bar. Month sections are plain HTML (no JS, nothing moves); only the "In the sky"
// fact lists sit in <details>.
import { Link } from '@/i18n/navigation'
import { getTranslations } from 'next-intl/server'
import PageHeader from '@/components/PageHeader'
import JsonLd from '@/components/JsonLd'
import ShareBar from '@/components/ShareBar'
import { pageGraph, absoluteUrl } from '@/lib/seo'
import { siteUrl } from '@/lib/site'
import { SIGN_SLUGS } from '@/lib/signSlugs'
import { fill, signVars } from '@/lib/yearly/compose'
import { signModel, hubPath, signPath, ogPath } from '@/lib/yearly/pages'
import { otherSystem, CURRENT } from '@/lib/yearly/years'
import EnergyStrip from './EnergyStrip'
import YearCta from './YearCta'

const TONE_ICON = { ease: 'fa-sun', steady: 'fa-circle-half-stroke', focus: 'fa-feather' }

/** A top banner on an older year's pages once the next year is CURRENT ("2028 is here →"). */
export function NewerYear({ t, system, year, locale, slug }) {
  const y = new Intl.NumberFormat({ en: 'en-IN', hi: 'hi-IN', bn: 'bn-IN' }[locale] || 'en-IN', { useGrouping: false }).format(year)
  return (
    <p className="ye-newer" role="note">
      <Link href={slug ? signPath(system, slug, year) : hubPath(system, year)}>{fill(t.ui.crumbHub[system], { year: y })} →</Link>
    </p>
  )
}

export default async function YearSignPage({ locale, system, year, slug }) {
  const { page: p, t, fmt, ready } = signModel(locale, system, year, slug)
  const nav = await getTranslations('nav')
  const path = signPath(system, slug, year)
  const v = signVars(t, system, slug, fmt)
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
  const labels = p.months.map((m) => m.label)
  const other = otherSystem(system)
  const i = SIGN_SLUGS.indexOf(slug)
  const prev = SIGN_SLUGS[(i + 11) % 12], next = SIGN_SLUGS[(i + 1) % 12]
  // Key dates grouped by month, in order.
  const byMonth = []
  for (const k of p.keyDates) {
    const last = byMonth[byMonth.length - 1]
    if (last && last.month === k.month) last.items.push(k)
    else byMonth.push({ month: k.month, items: [k] })
  }
  const tone = (m) => <span className={`ye-badge ye-${m.tone}`}><i className={`fas ${TONE_ICON[m.tone]} me-1`} aria-hidden="true" />{t.ui.tone[m.tone]}</span>

  return (
    <article className="ye-page">
      <JsonLd data={graph} />
      {year < CURRENT && <NewerYear t={t} system={system} year={CURRENT} locale={locale} slug={slug} />}
      <PageHeader crumbs={crumbs} eyebrow={fill(t.ui.signEyebrow[system], v)} eyebrowIcon={system === 'vedic' ? 'fa-moon' : 'fa-sun'} title={p.h1} subtitle={p.headline} width={900} />
      <div className="section-dark py-4">
        <div className="container mw-900">
          {!ready && <p className="kit-note" role="note">{t.ui.draft}</p>}

          <section className="cosmic-card ye-glance mb-4" aria-labelledby="ye-glance">
            <h2 id="ye-glance" className="kit-sub">{fill(t.ui.glance, v)}</h2>
            <ul className="ye-summary">{p.summary.map((s, k) => <li key={k}>{s}</li>)}</ul>
            <dl className="ye-months">
              <div className="ye-months-best"><dt><i className="fas fa-star me-1" aria-hidden="true" />{t.ui.best}</dt><dd>{p.best.map((m, k) => <span key={m}>{k > 0 && ', '}<a href={`#${p.months[m].id}`}>{months[m]}</a></span>)}</dd></div>
              <div className="ye-months-pace"><dt><i className="fas fa-feather me-1" aria-hidden="true" />{t.ui.pace}</dt><dd>{p.pace.map((m, k) => <span key={m}>{k > 0 && ', '}<a href={`#${p.months[m].id}`}>{months[m]}</a></span>)}</dd></div>
            </dl>
            <EnergyStrip energy={p.energy} months={months} labels={labels} best={p.best} pace={p.pace} label={t.ui.energy} hrefFor={(m) => `#${p.months[m].id}`} values={[0, 1, 2, 3, 4, 5].map((n) => fill(t.ui.energyValue, { n: fmt.num(n) }))} />
            <p className="ye-hint">{t.ui.energyHint}</p>
            {system === 'vedic' && <p className="ye-hint ye-moon-note">{fill(t.ui.moonSignNote, v)} <Link href="/kundli">{t.ui.moonSignLink}</Link></p>}
            <p className="ye-glance-links mb-0">
              <Link href={signPath(other, slug, year)} prefetch={false}><i className={`fas ${other === 'vedic' ? 'fa-moon' : 'fa-sun'} me-2`} aria-hidden="true" />{fill(t.ui.switchTo[other], { ...signVars(t, other, slug, fmt), alias: p.name })}</Link>
              <a href="#keep"><i className="fas fa-bell me-2" aria-hidden="true" />{fill(t.ui.ctaTitle, v)}</a>
            </p>
          </section>

          <section className="mb-4" aria-labelledby="ye-themes">
            <h2 id="ye-themes" className="ye-h2">{fill(t.ui.themes, v)}</h2>
            <div className="row g-3">
              {[['love', t.ui.themeLove, 'fa-heart'], ['work', t.ui.themeWork, 'fa-briefcase'], ['wellbeing', t.ui.themeWellbeing, 'fa-seedling']].map(([k, label, icon]) => (
                <div className="col-md-4" key={k}>
                  <div className={`cosmic-card ye-theme ye-theme-${k} h-100`}><h3 className="ye-theme-title"><i className={`fas ${icon} me-2`} aria-hidden="true" />{label}</h3><p className="mb-0">{p.themes[k]}</p></div>
                </div>
              ))}
            </div>
          </section>

          <section className="mb-4" aria-labelledby="ye-sky">
            <h2 id="ye-sky" className="ye-h2">{fill(t.ui.yearSky, v)}</h2>
            <ul className="ye-yearsky">{p.glance.map((g, k) => <li key={k}><span>{g.text}</span> <span className="ye-range">{g.range}</span></li>)}</ul>
          </section>

          <h2 className="ye-h2" id="months">{fill(t.ui.months, v)}</h2>
          <nav className="ye-jump" aria-label={t.ui.jump}>
            <ol>
              {p.months.map((m) => <li key={m.id}><a href={`#${m.id}`} className={`ye-chip ye-${m.tone}`}><span aria-hidden="true">{m.label}</span><span className="visually-hidden">{m.name}: {t.ui.tone[m.tone]}</span></a></li>)}
            </ol>
          </nav>
          {p.months.map((m) => (
            <section key={m.id} id={m.id} className={`ye-month ye-m-${m.tone}`} aria-labelledby={`${m.id}-h`}>
              <h3 id={`${m.id}-h`} className="ye-month-h">{m.heading}</h3>
              <p className="ye-tone">{tone(m)} <span className="ye-tone-hint">{t.ui.toneHint[m.tone]}</span></p>
              <div className="prose-cosmic">
                <p>{m.intro}</p>
                {m.paras.map((x, k) => <p key={k}>{x.text}</p>)}
              </div>
              {m.events.length > 0 && <ul className="ye-events">{m.events.map((e, k) => <li key={k}>{e}</li>)}</ul>}
              <ul className="ye-lean list-unstyled">
                <li className="ye-lean-in"><i className="fas fa-seedling me-2" aria-hidden="true" /><strong>{t.ui.leanInto}:</strong> {m.lean}</li>
                <li className="ye-lean-gently"><i className="fas fa-feather me-2" aria-hidden="true" /><strong>{t.ui.goGently}:</strong> {m.gentle}</li>
              </ul>
              <details className="ye-facts">
                <summary>{t.ui.inTheSky}</summary>
                <ul>{m.facts.map((f, k) => <li key={k}>{f}</li>)}</ul>
              </details>
            </section>
          ))}

          <section className="mb-4 mt-5" aria-labelledby="ye-dates">
            <h2 id="ye-dates" className="ye-h2">{fill(t.ui.keyDates, v)}</h2>
            <p className="text-muted-cosmic">{fill(t.ui.keyDatesLead, v)}</p>
            <div className="ye-keydates">
              {byMonth.map((g) => (
                <div key={g.month} className="ye-kd-month">
                  <h3 className="ye-kd-h"><a href={`#${p.months[g.month].id}`}>{months[g.month]}</a></h3>
                  <ul>
                    {g.items.map((k, n) => <li key={n}><time dateTime={k.date}>{k.text}</time>{k.sky && <> · <Link href={`/sky/${k.sky}`}>{t.ui.skyLink}</Link></>}</li>)}
                  </ul>
                </div>
              ))}
            </div>
          </section>

          <section className="cosmic-card ye-cta mb-4" aria-labelledby="ye-cta" id="keep">
            <h2 id="ye-cta" className="kit-sub">{fill(t.ui.ctaTitle, v)}</h2>
            <p className="ye-cta-lead">{fill(system === 'vedic' ? t.ui.ctaLeadVedic : t.ui.ctaLead, v)}</p>
            <YearCta
              slug={slug} name={p.name}
              vedic={system === 'vedic' ? { note: fill(t.ui.ctaVedicNote, v), link: fill(t.ui.ctaVedicLink, v), href: hubPath('western', year) } : undefined}
              labels={{
                installTitle: t.ui.ctaInstall, installHint: t.ui.ctaInstallHint, signIn: t.ui.ctaSignIn, signInHint: t.ui.ctaSignInHint,
                remindHint: fill(t.ui.ctaRemindHint, v),
              }}
            />
          </section>

          <section aria-labelledby="ye-faq" className="prose-cosmic" id="faq">
            <h2 id="ye-faq" className="ye-h2">{t.ui.faq}</h2>
            {p.faq.map(([q, a], k) => <details key={k} className="faq-item"><summary>{q}</summary><p>{a}</p></details>)}
          </section>

          <nav className="ye-signnav" aria-label={fill(t.ui.crumbHub[system], v)}>
            <Link href={signPath(system, prev, year)} prefetch={false}>← {fill(t.ui.crumbSign[system], signVars(t, system, prev, fmt))}</Link>
            <Link href={hubPath(system, year)} prefetch={false}>{fill(t.ui.crumbHub[system], v)}</Link>
            <Link href={signPath(system, next, year)} prefetch={false}>{fill(t.ui.crumbSign[system], signVars(t, system, next, fmt))} →</Link>
          </nav>
          <p className="kit-note mt-4">{fill(t.ui.method[system], v)}</p>
          <p className="kit-note">{t.ui.disclaimer}</p>
        </div>
      </div>
      <ShareBar url={absoluteUrl(locale, path)} title={p.title} text={p.shareText} />
    </article>
  )
}
