import { getTranslations, setRequestLocale } from 'next-intl/server'
import { buildMetadata } from '@/lib/seo'
import AccountView from '@/components/account/AccountView'

// Personal account settings: not for search results.
export async function generateMetadata({ params }) {
  const { locale } = await params
  const t = await getTranslations({ locale, namespace: 'meta' })
  return {
    ...buildMetadata({ locale, path: '/account', title: t('accountTitle'), description: t('accountDescription') }),
    robots: { index: false, follow: false },
  }
}

export default async function Page({ params }) {
  const { locale } = await params
  setRequestLocale(locale)
  return <AccountView />
}
