import { getTranslations, setRequestLocale } from 'next-intl/server'
import { buildMetadata, pageGraph, absoluteUrl } from '@/lib/seo'
import PageHeader from '@/components/PageHeader'
import { hubPath, CURRENT, yearLabel } from '@/lib/yearly/years'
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
  const yl = await getTranslations('yearly')
  const crumbs = [{ name: nav('home'), path: '' }, { name: nav('kundli'), path: '/kundli' }]
  const graph = pageGraph({ locale, path: '/kundli', page: 'kundli', title: meta('kundliTitle'), description: meta('kundliDescription'), crumbs })

  return (
    <>
      <JsonLd data={graph} />
      <PageHeader crumbs={crumbs} title={t('kundliTitle')} subtitle={t('kundliSub')} width={1100}>
        <p className="ye-promo mt-3 mb-0"><i className="fas fa-moon" aria-hidden="true" />
          <Link href={hubPath('vedic')} prefetch={false}>{yl('vedicLink', { year: yearLabel(locale, CURRENT) })} →</Link>
        </p>
      </PageHeader>
      <section className="section-dark py-4">
        <div className="container mw-1100">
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
