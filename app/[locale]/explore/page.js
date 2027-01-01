import { getTranslations, setRequestLocale } from 'next-intl/server'
import { buildMetadata, pageGraph } from '@/lib/seo'
import PageHeader from '@/components/PageHeader'
import JsonLd from '@/components/JsonLd'
import ListRows from '@/components/ListRows'
import SkyLinks from '@/components/sky/SkyLinks'
import { siteDayKey } from '@/lib/siteDay'
import { expireAtMidnight } from '@/lib/dayExpiry'

// Phone hub for the astrology pages that have no tab of their own.
// The "coming up in the sky" links change with the day (lib/sky/explainers.js showFrom/showUntil).
// Rendered once a day:
// expires at midnight, India time (lib/dayExpiry.js).
export const revalidate = 86400

export async function generateMetadata({ params }) {
  const { locale } = await params
  const t = await getTranslations({ locale, namespace: 'meta' })
  return buildMetadata({ locale, path: '/explore', title: t('exploreTitle'), description: t('exploreDescription'), page: 'explore' })
}

export default async function ExplorePage({ params }) {
  const { locale } = await params
  setRequestLocale(locale)
  await expireAtMidnight()
  const t = await getTranslations('explore')
  const nav = await getTranslations('nav')
  const meta = await getTranslations('meta')
  const crumbs = [{ name: nav('home'), path: '' }, { name: nav('explore'), path: '/explore' }]
  const graph = pageGraph({ locale, path: '/explore', page: 'explore', pageType: 'CollectionPage', title: meta('exploreTitle'), description: meta('exploreDescription'), crumbs })

  const tools = [
    { href: '/signs', icon: 'fa-star', title: nav('signs'), subtitle: t('signs') },
    { href: '/panchang', icon: 'fa-om', title: nav('panchang'), subtitle: t('panchang') },
    { href: '/kundli', icon: 'fa-dharmachakra', title: nav('kundli'), subtitle: t('kundli') },
    { href: '/compatibility', icon: 'fa-heart', title: nav('compatibility'), subtitle: t('compatibility') },
    { href: '/eclipse', icon: 'fa-circle-half-stroke', title: nav('eclipse'), subtitle: t('eclipse') },
  ]
  const progress = [{ href: '/achievements', icon: 'fa-trophy', title: nav('awards'), subtitle: t('achievements') }]

  return (
    <div className="app-shell">
      <JsonLd data={graph} />
      <div className="container mw-760">
        <PageHeader band={false} crumbs={crumbs} title={t('title')} subtitle={t('subtitle')} />
        <ListRows rows={tools} label={t('title')} className="mb-4" />
        <SkyLinks day={siteDayKey()} id="explore-sky" className="mb-4" />
        <h2 id="explore-progress" className="app-section-title">{t('progress')}</h2>
        <ListRows rows={progress} labelledBy="explore-progress" />
      </div>
    </div>
  )
}
