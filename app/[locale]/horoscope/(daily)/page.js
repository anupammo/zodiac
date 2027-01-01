import { getTranslations, setRequestLocale } from 'next-intl/server'
import { buildMetadata, pageGraph } from '@/lib/seo'
import HoroscopeView from '@/components/HoroscopeView'
import PageHeader from '@/components/PageHeader'
import JsonLd from '@/components/JsonLd'
import ShareBar from '@/components/ShareBar'
import WhatsAppFollow from '@/components/WhatsAppFollow'
import { absoluteUrl } from '@/lib/seo'
import MySignScript from '@/components/kit/MySignScript'
import { poolsFor } from '@/lib/kit/pools'
import { factsAround, siteDayKey } from '@/lib/kit/sky'
import SkyLinks from '@/components/sky/SkyLinks'
import { Link } from '@/i18n/navigation'
import { hubPath, yearFor, yearLabel } from '@/lib/yearly/years'
import { expireAtMidnight } from '@/lib/dayExpiry'

// The server-rendered reading follows the calendar. Rendered once a day:
// expires at midnight, India time (lib/dayExpiry.js).
export const revalidate = 86400

export async function generateMetadata({ params }) {
  const { locale } = await params
  const t = await getTranslations({ locale, namespace: 'meta' })
  return buildMetadata({ locale, path: '/horoscope', title: t('horoscopeTitle'), description: t('horoscopeDescription'), page: 'horoscope' })
}

export default async function HoroscopePage({ params }) {
  const { locale } = await params
  setRequestLocale(locale)
  await expireAtMidnight()
  const t = await getTranslations('horoscope')
  const meta = await getTranslations('meta')
  const nav = await getTranslations('nav')
  const yl = await getTranslations('yearly')
  const crumbs = [{ name: nav('home'), path: '' }, { name: nav('horoscope'), path: '/horoscope' }]
  // The site day (India time), the same day the sign pages and the daily post use.
  const today = siteDayKey()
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
      >
        {/* The year's forecast, month by month (docs/YEARLY_2027.md "Internal links"). */}
        <p className="ye-promo mt-3 mb-0"><i className="fas fa-calendar-days" aria-hidden="true" />
          <Link href={hubPath('western', yearFor(today))} prefetch={false}>{yl('banner', { year: yearLabel(locale, yearFor(today)) })} →</Link>
        </p>
      </PageHeader>
      <MySignScript />
      {/* This language's do/don't pools (about 9–11 kB gzipped) and a few kB of planet
          facts reach the browser, so it can compose the current site day itself. */}
      <HoroscopeView initialDate={today} kitPools={poolsFor(locale)} skyFacts={factsAround(today)} />
      <div className="container mw-900"><SkyLinks day={today} className="mb-4" /><WhatsAppFollow /></div>
      <ShareBar url={absoluteUrl(locale, '/horoscope')} title={meta('horoscopeTitle')} />
    </>
  )
}
