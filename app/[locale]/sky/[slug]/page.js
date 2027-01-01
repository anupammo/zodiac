import { getTranslations, setRequestLocale } from 'next-intl/server'
import { Link } from '@/i18n/navigation'
import { buildMetadata, pageGraph, pageDates, absoluteUrl } from '@/lib/seo'
import { siteUrl } from '@/lib/site'
import { getAllSigns } from '@/lib/zodiacData'
import { houseOf } from '@/lib/kit/compose'
import { EXPLAINERS, SKY_SLUGS } from '@/lib/sky/explainers'
import { skyContent, skyVars, fill, houseSign, skyTeaser } from '@/lib/sky/content'
import PageHeader from '@/components/PageHeader'
import JsonLd from '@/components/JsonLd'
import ShareBar from '@/components/ShareBar'
import ListRows from '@/components/ListRows'
import { hubPath, signPath, isYear, yearLabel } from '@/lib/yearly/years'
import DoDont from '@/components/kit/DoDont'

// Timely explainers about one sky event each (lib/sky/explainers.js). Fully static:
// the facts are fixed and checked against astronomy-engine by tests/unit/sky.test.mjs.
export const dynamicParams = false

export function generateStaticParams() {
  return SKY_SLUGS.map((slug) => ({ slug }))
}

async function article(slug, locale) {
  const astro = await getTranslations({ locale, namespace: 'astro' })
  const cosmic = await getTranslations({ locale, namespace: 'cosmic' })
  const yl = await getTranslations({ locale, namespace: 'yearly' })
  const vars = skyVars(slug, locale, { nakshatra: (i) => astro(`names.nakshatra.${i}`), mantra: (p) => cosmic(`mantra.${p}`) })
  return fill(skyContent(locale).articles[slug], vars)
}

export async function generateMetadata({ params }) {
  const { slug, locale } = await params
  const a = await article(slug, locale)
  return buildMetadata({
    locale, path: `/sky/${slug}`, page: 'sky', own: EXPLAINERS[slug], type: 'article', title: a.metaTitle, description: a.description,
    image: `${siteUrl}/og/${slug}.png`, imageAlt: a.title,
  })
}

export default async function SkyPage({ params }) {
  const { slug, locale } = await params
  setRequestLocale(locale)
  const a = await article(slug, locale)
  const ui = skyContent(locale).ui
  const nav = await getTranslations('nav')
  const cosmic = await getTranslations('cosmic')
  const path = `/sky/${slug}`
  const isEclipse = EXPLAINERS[slug].kind === 'lunar'
  const crumbs = isEclipse
    ? [{ name: nav('home'), path: '' }, { name: nav('eclipse'), path: '/eclipse' }, { name: a.title, path }]
    : [{ name: nav('home'), path: '' }, { name: nav('explore'), path: '/explore' }, { name: a.title, path }]
  const graph = pageGraph({
    locale, path, page: 'sky', own: EXPLAINERS[slug], title: a.metaTitle, description: a.description, crumbs, image: `${siteUrl}/og/${slug}.png`,
    article: { articleSection: ui.section, about: { '@type': 'Thing', name: a.title } },
  })
  graph['@graph'].push({
    '@type': 'FAQPage', '@id': `${absoluteUrl(locale, path)}#faq`, inLanguage: locale,
    mainEntity: a.faq.map(([q, ans]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: ans } })),
  })
  const target = houseSign(slug)
  const signs = getAllSigns(locale).map((s, i) => ({ ...s, house: houseOf(target, i) }))
  // The yearly forecast of the explainer's year (Vedic for Makar Sankranti), when it has pages.
  const yNum = Number(slug.match(/(\d{4})$/)?.[1])
  const yearly = isYear(yNum) ? { year: yNum, label: yearLabel(locale, yNum), system: EXPLAINERS[slug].kind === 'sankranti' ? 'vedic' : 'western' } : null
  const other = SKY_SLUGS.filter((s) => s !== slug).map((s) => skyTeaser(s, locale))
  const related = [
    ...other.map((t) => ({ href: `/sky/${t.slug}`, icon: t.icon, title: t.title, subtitle: t.short })),
    { href: '/eclipse', icon: 'fa-circle-half-stroke', title: nav('eclipse'), subtitle: ui.eclipses },
    { href: '/horoscope', icon: 'fa-moon', title: nav('horoscope'), subtitle: ui.horoscope },
    { href: '/panchang', icon: 'fa-om', title: nav('panchang'), subtitle: ui.panchang },
  ]
  const dodont = { do: a.do.map((text, i) => ({ id: `d${i}`, text })), dont: a.dont.map((text, i) => ({ id: `x${i}`, text })) }

  return (
    <>
      <JsonLd data={graph} />
      <article>
        <PageHeader crumbs={crumbs} eyebrow={ui.section} eyebrowIcon={EXPLAINERS[slug].icon} title={a.title} subtitle={a.lead} dates={pageDates('sky', locale, undefined, EXPLAINERS[slug])} width={820} />
        <div className="section-dark py-4">
          <div className="container mw-820">
            <section className="cosmic-card p-3 p-md-4 mb-4" aria-labelledby="sky-glance">
              <h2 id="sky-glance" className="kit-sub">{ui.glance}</h2>
              <dl className="sky-facts mb-0">
                {a.glance.map(([k, v]) => (
                  <div key={k}><dt className="fact-label">{k}</dt><dd>{v}</dd></div>
                ))}
              </dl>
            </section>
            <div className="prose-cosmic">
              {a.sections.map((s, i) => (
                <section key={i} aria-labelledby={`sky-s${i}`}>
                  <h2 id={`sky-s${i}`}>{s.h}</h2>
                  {s.p.map((p, j) => <p key={j}>{p}</p>)}
                </section>
              ))}
              <section aria-label={`${cosmic('dos')} · ${cosmic('donts')}`} className="my-4">
                <DoDont data={dodont} />
              </section>
              <section aria-labelledby="sky-signs">
                <h2 id="sky-signs">{ui.forSigns}</h2>
                <p>{a.signsIntro}</p>
                <ul className="sky-signs list-unstyled">
                  {signs.map((s) => (
                    <li key={s.slug}>
                      <Link href={`/signs/${s.slug}`} className="sky-sign-name">{s.name}</Link>
                      {yearly && <Link href={signPath(yearly.system, s.slug, yearly.year)} prefetch={false} className="ms-2" aria-label={`${s.name} ${yearly.label}`}>{yearly.label} →</Link>}
                      <span className="fact-label"> · {fill(ui.house, { ord: cosmic(`houseOrd.${s.house}`), area: cosmic(`houseArea.${s.house}`) })}</span>
                      <p className="mb-0">{a.houses[s.house]}</p>
                    </li>
                  ))}
                </ul>
                {yearly && <p className="ye-promo"><i className="fas fa-calendar-days" aria-hidden="true" /><Link href={hubPath(yearly.system, yearly.year)} prefetch={false}>{yl('skyLink')} →</Link></p>}
              </section>
              <section aria-labelledby="sky-trad">
                <h2 id="sky-trad">{a.trad.h}</h2>
                {a.trad.p.map((p, j) => <p key={j}>{p}</p>)}
              </section>
              <section aria-labelledby="sky-faq">
                <h2 id="sky-faq">{ui.faq}</h2>
                {a.faq.map(([q, ans], i) => (
                  <details key={i} className="faq-item">
                    <summary>{q}</summary>
                    <p>{ans}</p>
                  </details>
                ))}
              </section>
              <p className="kit-note mt-4"><i className="fas fa-circle-info me-1" aria-hidden="true" />{ui.method}</p>
              <h2 id="sky-related">{ui.related}</h2>
            </div>
            <ListRows rows={related} labelledBy="sky-related" />
          </div>
        </div>
      </article>
      <ShareBar url={absoluteUrl(locale, path)} title={a.title} />
    </>
  )
}
