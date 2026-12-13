import { getTranslations, setRequestLocale } from 'next-intl/server'
import StarField from '@/components/StarField'
import { buildMetadata, pageGraph, pageDates, absoluteUrl } from '@/lib/seo'
import Breadcrumbs from '@/components/Breadcrumbs'
import PageDates from '@/components/PageDates'
import JsonLd from '@/components/JsonLd'
import ShareBar from '@/components/ShareBar'
import KundliView from '@/components/astro/Kundli'
import { Link } from '@/i18n/navigation'

export async function generateMetadata({ params }) {
  const { locale } = await params
  const t = await getTranslations({ locale, namespace: 'meta' })
  return buildMetadata({ locale, path: '/kundli', title: t('kundliTitle'), description: t('kundliDescription'), page: 'kundli' })
}

export default async function KundliPage({ params }) {
  const { locale } = await params
  setRequestLocale(locale)
  const t = await getTranslations('astro')
  const meta = await getTranslations('meta')
  const nav = await getTranslations('nav')
  const crumbs = [{ name: nav('home'), path: '' }, { name: nav('kundli'), path: '/kundli' }]
  const graph = pageGraph({ locale, path: '/kundli', page: 'kundli', title: meta('kundliTitle'), description: meta('kundliDescription'), crumbs })

  return (
    <>
      <JsonLd data={graph} />
      <section className="astro-hero">
        <StarField count={50} />
        <div className="container py-5 text-center" style={{ position: 'relative', zIndex: 2 }}>
          <div className="d-flex justify-content-center"><Breadcrumbs crumbs={crumbs} /></div>
          <h1 className="hero-title mb-3"><span className="shimmer-text">{t('kundliTitle')}</span></h1>
          <p className="hero-subtitle mx-auto" style={{ maxWidth: 620 }}>{t('kundliSub')}</p>
          <PageDates dates={pageDates('kundli', locale)} />
        </div>
      </section>
      <section className="section-dark py-4">
        <div className="container" style={{ maxWidth: 1100 }}>
          <KundliView />
          <div className="text-center mt-4">
            <Link href="/panchang" className="btn btn-cosmic px-4"><i className="fas fa-om me-2" aria-hidden="true" />{t('panchangCta')}</Link>
          </div>
        </div>
      </section>
      <ShareBar url={absoluteUrl(locale, '/kundli')} title={meta('kundliTitle')} />
    </>
  )
}
