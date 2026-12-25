import { getTranslations, setRequestLocale } from 'next-intl/server'
import { buildMetadata, pageGraph, todayKey } from '@/lib/seo'
import HoroscopeView from '@/components/HoroscopeView'
import PageHeader from '@/components/PageHeader'
import JsonLd from '@/components/JsonLd'
import ShareBar from '@/components/ShareBar'
import WhatsAppFollow from '@/components/WhatsAppFollow'
import { absoluteUrl } from '@/lib/seo'
import MySignScript from '@/components/kit/MySignScript'
import { poolsFor } from '@/lib/kit/pools'
import { factsAround, siteDayKey } from '@/lib/kit/sky'

// Regenerate hourly so the server-rendered reading follows the calendar.
export const revalidate = 3600

export async function generateMetadata({ params }) {
  const { locale } = await params
  const t = await getTranslations({ locale, namespace: 'meta' })
  return buildMetadata({ locale, path: '/horoscope', title: t('horoscopeTitle'), description: t('horoscopeDescription'), page: 'horoscope' })
}

export default async function HoroscopePage({ params }) {
  const { locale } = await params
  setRequestLocale(locale)
  const t = await getTranslations('horoscope')
  const meta = await getTranslations('meta')
  const nav = await getTranslations('nav')
  const crumbs = [{ name: nav('home'), path: '' }, { name: nav('horoscope'), path: '/horoscope' }]
  const graph = pageGraph({ locale, path: '/horoscope', page: 'horoscope', title: meta('horoscopeTitle'), description: meta('horoscopeDescription'), crumbs })

  return (
    <>
      <JsonLd data={graph} />
      <PageHeader
        crumbs={crumbs}
        eyebrow={t('badge')}
        eyebrowIcon="fa-moon"
        title={`${t('titleStart')} ${t('titleHighlight')}`}
        subtitle={t('subtitle')}
      />
      <MySignScript />
      {/* Only this language's pools and a few kB of planet facts reach the browser. */}
      <HoroscopeView initialDate={todayKey()} kitPools={poolsFor(locale)} skyFacts={factsAround(siteDayKey())} />
      <div className="container" style={{ maxWidth: 900 }}><WhatsAppFollow /></div>
      <ShareBar url={absoluteUrl(locale, '/horoscope')} title={meta('horoscopeTitle')} />
    </>
  )
}
