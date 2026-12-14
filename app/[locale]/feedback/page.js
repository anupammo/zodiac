import { getTranslations, setRequestLocale } from 'next-intl/server'
import StarField from '@/components/StarField'
import Breadcrumbs from '@/components/Breadcrumbs'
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
      <section className="astro-hero">
        <StarField count={40} />
        <div className="container py-5 text-center" style={{ position: 'relative', zIndex: 2 }}>
          <div className="d-flex justify-content-center"><Breadcrumbs crumbs={crumbs} /></div>
          <h1 className="hero-title mb-3"><span className="shimmer-text">{t('title')}</span></h1>
          <p className="hero-subtitle mx-auto mb-0" style={{ maxWidth: 620 }}>{t('sub')}</p>
        </div>
      </section>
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
