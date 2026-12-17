import { getTranslations, setRequestLocale } from 'next-intl/server'
import PageHeader from '@/components/PageHeader'
import FeedbackForm from '@/components/FeedbackForm'
import { buildMetadata } from '@/lib/seo'
import { supportEmail } from '@/lib/site'

export async function generateMetadata({ params }) {
  const { locale } = await params
  const t = await getTranslations({ locale, namespace: 'meta' })
  return { ...buildMetadata({ locale, path: '/feedback', title: t('feedbackTitle'), description: t('feedbackDescription') }), robots: { index: false, follow: true } }
}

export default async function FeedbackPage({ params }) {
  const { locale } = await params
  setRequestLocale(locale)
  const t = await getTranslations('feedback')
  const nav = await getTranslations('nav')
  const crumbs = [{ name: nav('home'), path: '' }, { name: t('title'), path: '/feedback' }]
  return (
    <>
      <PageHeader crumbs={crumbs} title={t('title')} subtitle={t('sub')} width={680} />
      <section className="section-dark py-4">
        <div className="container" style={{ maxWidth: 680 }}>
          <FeedbackForm />
          {supportEmail && (
            <p className="text-center muted small mt-4">
              {t('orEmail')} <a href={`mailto:${supportEmail}`} className="footer-link">{supportEmail}</a>
            </p>
          )}
        </div>
      </section>
    </>
  )
}
