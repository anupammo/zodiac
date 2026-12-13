import { getTranslations, setRequestLocale } from 'next-intl/server'
import StarField from '@/components/StarField'
import { buildMetadata } from '@/lib/seo'
import InviteMatch from '@/components/compat/InviteMatch'

// Personal invite links: not for search results.
export async function generateMetadata({ params }) {
  const { locale } = await params
  const t = await getTranslations({ locale, namespace: 'compatibility' })
  return {
    ...buildMetadata({ locale, path: '/compatibility/invite', title: t('inviteMetaTitle'), description: t('inviteMetaDescription') }),
    robots: { index: false, follow: true },
  }
}

export default async function InvitePage({ params }) {
  const { locale } = await params
  setRequestLocale(locale)
  const t = await getTranslations('compatibility')
  return (
    <section className="astro-hero" style={{ minHeight: '100vh' }}>
      <StarField count={50} />
      <div className="container py-5" style={{ position: 'relative', zIndex: 2, maxWidth: 760 }}>
        <h1 className="visually-hidden">{t('inviteMetaTitle')}</h1>
        <InviteMatch />
      </div>
    </section>
  )
}
