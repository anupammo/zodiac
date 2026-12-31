import { useTranslations } from 'next-intl'
import { Link } from '@/i18n/navigation'
import StarField from '@/components/StarField'

export default function NotFound() {
  const t = useTranslations('notFound')
  return (
    <section className="hero-section min-vh-80">
      <StarField />
      <div className="container text-center py-5 layer-above">
        <div className="animate-float mb-4 emoji-2xl">🪐</div>
        <h1 className="notice-title">
          {t('title')}
        </h1>
        <p className="notice-text">{t('text')}</p>
        <Link href="/" className="btn btn-gold px-4">
          <i className="fas fa-home me-2" aria-hidden="true" />
          {t('home')}
        </Link>
      </div>
    </section>
  )
}
