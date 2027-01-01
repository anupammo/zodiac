import { getTranslations, setRequestLocale } from 'next-intl/server'
import { buildMetadata, pageGraph, pageDates, absoluteUrl } from '@/lib/seo'
import PageHeader from '@/components/PageHeader'
import JsonLd from '@/components/JsonLd'
import ShareBar from '@/components/ShareBar'
import EclipseView from '@/components/astro/Eclipses'
import { Link } from '@/i18n/navigation'
import SkyLinks from '@/components/sky/SkyLinks'
import { siteDayKey } from '@/lib/siteDay'
import { expireAtMidnight } from '@/lib/dayExpiry'

const FAQ = ['q1', 'q2', 'q3', 'q4']

// The "coming up in the sky" links change with the day (lib/sky/explainers.js showFrom/showUntil).
// Rendered once a day:
// expires at midnight, India time (lib/dayExpiry.js).
export const revalidate = 86400

export async function generateMetadata({ params }) {
  const { locale } = await params
  const t = await getTranslations({ locale, namespace: 'meta' })
  return buildMetadata({ locale, path: '/eclipse', title: t('eclipseTitle'), description: t('eclipseDescription'), page: 'eclipse' })
}

export default async function EclipsePage({ params }) {
  const { locale } = await params
  setRequestLocale(locale)
  await expireAtMidnight()
  const e = await getTranslations('eclipse')
  const meta = await getTranslations('meta')
  const nav = await getTranslations('nav')
  const crumbs = [{ name: nav('home'), path: '' }, { name: nav('panchang'), path: '/panchang' }, { name: nav('eclipse'), path: '/eclipse' }]
  const faq = FAQ.map((k) => ({ q: e(`faq.${k}`), a: e(`faq.${k}a`) }))
  const graph = pageGraph({
    locale, path: '/eclipse', page: 'eclipse', pageType: 'FAQPage', title: meta('eclipseTitle'), description: meta('eclipseDescription'), crumbs,
  })
  // FAQPage carries the questions as its main entity.
  graph['@graph'].find((n) => n['@type'] === 'FAQPage').mainEntity = faq.map(({ q, a }) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } }))
  const city = locale === 'bn' ? 'kolkata' : 'delhi'
  const watch = ['watch1', 'watch2', 'watch3', 'watch4', 'watch5']

  return (
    <>
      <JsonLd data={graph} />
      <article>
        <PageHeader crumbs={crumbs} title={e('title')} subtitle={e('sub')} dates={pageDates('eclipse', locale)} width={900} />
        <section className="section-dark py-4">
          <div className="container mw-900">
            <EclipseView initialCity={city} />
            <SkyLinks day={siteDayKey()} only="lunar" id="e-sky" className="mt-4" />
            <div className="prose-cosmic mt-5">
              <section aria-labelledby="e-lunar">
                <h2 id="e-lunar">{e('lunarH')}</h2>
                <p>{e('lunarP')}</p>
                <p>{e('lunarKinds')}</p>
              </section>
              <section aria-labelledby="e-solar">
                <h2 id="e-solar">{e('solarH')}</h2>
                <p>{e('solarP')}</p>
              </section>
              <section aria-labelledby="e-watch">
                <h2 id="e-watch">{e('watchH')}</h2>
                <ul>{watch.map((k) => <li key={k}>{e(k)}</li>)}</ul>
              </section>
              <section aria-labelledby="e-trad">
                <h2 id="e-trad">{e('tradH')}</h2>
                <p>{e('tradP')}</p>
                <p>{e('tradP2')}</p>
              </section>
              <section aria-labelledby="e-faq">
                <h2 id="e-faq">{e('faqH')}</h2>
                {faq.map(({ q, a }, i) => (
                  <details key={i} className="faq-item">
                    <summary>{q}</summary>
                    <p>{a}</p>
                  </details>
                ))}
              </section>
            </div>
            <div className="text-center mt-4">
              <Link href="/panchang" className="btn btn-cosmic px-4"><i className="fas fa-om me-2" aria-hidden="true" />{e('panchangCta')}</Link>
            </div>
          </div>
        </section>
      </article>
      <ShareBar url={absoluteUrl(locale, '/eclipse')} title={meta('eclipseTitle')} />
    </>
  )
}
