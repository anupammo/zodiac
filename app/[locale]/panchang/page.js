import { getTranslations, setRequestLocale } from 'next-intl/server'
import { buildMetadata, pageGraph, absoluteUrl } from '@/lib/seo'
import PageHeader from '@/components/PageHeader'
import { hubPath, CURRENT, yearLabel } from '@/lib/yearly/years'
import JsonLd from '@/components/JsonLd'
import ShareBar from '@/components/ShareBar'
import PanchangView from '@/components/astro/Panchang'
import { dateKey, localDate } from '@/lib/astro'
import { Link } from '@/i18n/navigation'
import { expireAtMidnight } from '@/lib/dayExpiry'

// The server renders today's Panchang for a default city;
// the browser then switches to the visitor's own place and date.
// Rendered once a day:
// expires at midnight, India time (lib/dayExpiry.js).
export const revalidate = 86400

export async function generateMetadata({ params }) {
  const { locale } = await params
  const t = await getTranslations({ locale, namespace: 'meta' })
  return buildMetadata({ locale, path: '/panchang', title: t('panchangTitle'), description: t('panchangDescription'), page: 'panchang' })
}

export default async function PanchangPage({ params }) {
  const { locale } = await params
  setRequestLocale(locale)
  await expireAtMidnight()
  const t = await getTranslations('astro')
  const meta = await getTranslations('meta')
  const nav = await getTranslations('nav')
  const yl = await getTranslations('yearly')
  const crumbs = [{ name: nav('home'), path: '' }, { name: nav('panchang'), path: '/panchang' }]
  const graph = pageGraph({ locale, path: '/panchang', page: 'panchang', title: meta('panchangTitle'), description: meta('panchangDescription'), crumbs })
  const city = locale === 'bn' ? 'kolkata' : 'delhi'
  const key = dateKey(localDate(Date.now(), 'Asia/Kolkata'))

  return (
    <>
      <JsonLd data={graph} />
      <PageHeader crumbs={crumbs} title={t('panchangPageTitle')} subtitle={meta('panchangDescription')} width={1100}>
        <p className="ye-promo mt-3 mb-0"><i className="fas fa-moon" aria-hidden="true" />
          <Link href={hubPath('vedic')} prefetch={false}>{yl('vedicLink', { year: yearLabel(locale, CURRENT) })} →</Link>
        </p>
      </PageHeader>
      <section className="section-dark py-4">
        <div className="container mw-1100">
          <PanchangView initialKey={key} initialCity={city} />
          <div className="text-center mt-4">
            <Link href="/kundli" className="btn btn-gold px-4"><i className="fas fa-dharmachakra me-2" aria-hidden="true" />{t('kundliCta')}</Link>
          </div>
        </div>
      </section>
      <ShareBar url={absoluteUrl(locale, '/panchang')} title={meta('panchangTitle')} />
    </>
  )
}
