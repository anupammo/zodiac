import { getTranslations, setRequestLocale } from 'next-intl/server'
import { buildMetadata, pageGraph } from '@/lib/seo'
import Breadcrumbs from '@/components/Breadcrumbs'
import JsonLd from '@/components/JsonLd'
import ListRows from '@/components/ListRows'

// Phone hub for the astrology pages that have no tab of their own.
export async function generateMetadata({ params }) {
  const { locale } = await params
  const t = await getTranslations({ locale, namespace: 'meta' })
  return buildMetadata({ locale, path: '/explore', title: t('exploreTitle'), description: t('exploreDescription'), page: 'explore' })
}

export default async function ExplorePage({ params }) {
  const { locale } = await params
  setRequestLocale(locale)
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
      <div className="container" style={{ maxWidth: 760 }}>
        <Breadcrumbs crumbs={crumbs} />
        <header className="mb-4">
          <h1 className="app-title">{t('title')}</h1>
          <p className="app-subtitle">{t('subtitle')}</p>
        </header>
        <ListRows rows={tools} label={t('title')} className="mb-4" />
        <h2 id="explore-progress" className="app-section-title">{t('progress')}</h2>
        <ListRows rows={progress} labelledBy="explore-progress" />
      </div>
    </div>
  )
}
