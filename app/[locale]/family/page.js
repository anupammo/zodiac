import { getTranslations, setRequestLocale } from 'next-intl/server'
import { buildMetadata } from '@/lib/seo'
import FamilyView from '@/components/wellness/FamilyView'

// Personal, on-device dashboard: useful to people, not to search results.
export async function generateMetadata({ params }) {
  const { locale } = await params
  const t = await getTranslations({ locale, namespace: 'meta' })
  return {
    ...buildMetadata({ locale, path: '/family', title: t('familyTitle'), description: t('familyDescription') }),
    robots: { index: false, follow: true },
  }
}

export default async function Page({ params }) {
  const { locale } = await params
  setRequestLocale(locale)
  return <FamilyView />
}
