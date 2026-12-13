import { getTranslations, setRequestLocale } from 'next-intl/server'
import StarField from '@/components/StarField'
import { buildMetadata, pageGraph, pageDates, absoluteUrl } from '@/lib/seo'
import Breadcrumbs from '@/components/Breadcrumbs'
import PageDates from '@/components/PageDates'
import JsonLd from '@/components/JsonLd'
import ShareBar from '@/components/ShareBar'
import PanchangView from '@/components/astro/Panchang'
import { dateKey, localDate } from '@/lib/astro'
import { Link } from '@/i18n/navigation'

// The server renders today's Panchang for a default city (refreshed hourly);
// the browser then switches to the visitor's own place and date.
export const revalidate = 3600

export async function generateMetadata({ params }) {
  const { locale } = await params
  const t = await getTranslations({ locale, namespace: 'meta' })
  return buildMetadata({ locale, path: '/panchang', title: t('panchangTitle'), description: t('panchangDescription'), page: 'panchang' })
}

export default async function PanchangPage({ params }) {
  const { locale } = await params
  setRequestLocale(locale)
  const t = await getTranslations('astro')
  const meta = await getTranslations('meta')
  const nav = await getTranslations('nav')
  const crumbs = [{ name: nav('home'), path: '' }, { name: nav('panchang'), path: '/panchang' }]
  const graph = pageGraph({ locale, path: '/panchang', page: 'panchang', title: meta('panchangTitle'), description: meta('panchangDescription'), crumbs })
  const city = locale === 'bn' ? 'kolkata' : 'delhi'
  const key = dateKey(localDate(Date.now(), 'Asia/Kolkata'))

  return (
    <>
      <JsonLd data={graph} />
      <section className="astro-hero">
        <StarField count={50} />
        <div className="container py-5 text-center" style={{ position: 'relative', zIndex: 2 }}>
          <div className="d-flex justify-content-center"><Breadcrumbs crumbs={crumbs} /></div>
          <h1 className="hero-title mb-3"><span className="shimmer-text">{t('panchangPageTitle')}</span></h1>
          <p className="hero-subtitle mx-auto" style={{ maxWidth: 620 }}>{meta('panchangDescription')}</p>
          <PageDates dates={pageDates('panchang', locale)} />
        </div>
      </section>
      <section className="section-dark py-4">
        <div className="container" style={{ maxWidth: 1100 }}>
          <PanchangView initialKey={key} initialCity={city} />
          <div className="text-center mt-4">
            <Link href="/kundli" className="btn btn-gold px-4" style={{ color: '#1a0533' }}><i className="fas fa-dharmachakra me-2" aria-hidden="true" />{t('kundliCta')}</Link>
          </div>
        </div>
      </section>
      <ShareBar url={absoluteUrl(locale, '/panchang')} title={meta('panchangTitle')} />
    </>
  )
}
