import { getTranslations, setRequestLocale } from 'next-intl/server'
import { buildMetadata } from '@/lib/seo'
import AchievementsView from '@/components/wellness/AchievementsView'

// Personal, on-device dashboard: useful to people, not to search results.
export async function generateMetadata({ params }) {
  const { locale } = await params
  const t = await getTranslations({ locale, namespace: 'meta' })
  return {
    ...buildMetadata({ locale, path: '/achievements', title: t('awardsTitle'), description: t('awardsDescription') }),
    robots: { index: false, follow: true },
  }
}

export default async function Page({ params }) {
  const { locale } = await params
  setRequestLocale(locale)
  return <AchievementsView />
}
