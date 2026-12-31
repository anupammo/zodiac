import { getTranslations, setRequestLocale } from 'next-intl/server'
import { buildMetadata } from '@/lib/seo'
import TodayView from '@/components/wellness/TodayView'
import ProfilesScript from '@/components/wellness/ProfilesScript'

// Personal, on-device dashboard: useful to people, not to search results.
export async function generateMetadata({ params }) {
  const { locale } = await params
  const t = await getTranslations({ locale, namespace: 'meta' })
  return {
    ...buildMetadata({ locale, path: '/today', title: t('todayTitle'), description: t('todayDescription') }),
    robots: { index: false, follow: true },
  }
}

export default async function Page({ params }) {
  const { locale } = await params
  setRequestLocale(locale)
  return <><ProfilesScript /><TodayView /></>
}
