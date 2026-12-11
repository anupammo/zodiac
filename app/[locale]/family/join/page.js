import { getTranslations, setRequestLocale } from 'next-intl/server'
import JoinFamily from '@/components/wellness/JoinFamily'

// Invite landing page. The secret key is in the URL #fragment, which browsers never send to servers.
export async function generateMetadata({ params }) {
  const { locale } = await params
  const t = await getTranslations({ locale, namespace: 'familySync' })
  return { title: t('joinTitle'), robots: { index: false, follow: false }, referrer: 'no-referrer' }
}

export default async function Page({ params }) {
  const { locale } = await params
  setRequestLocale(locale)
  return <JoinFamily />
}
