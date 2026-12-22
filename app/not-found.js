// All site CSS, in cascade order (one shared list, see app/site-styles.js).
import '@/app/site-styles'
import { getTranslations } from 'next-intl/server'
import { routing } from '@/i18n/routing'
import ViewTransitionGuard from '@/components/ViewTransitionGuard'

// Not the site's 404 page: unknown URLs are rejected before rendering and drawn by
// app/global-not-found.js, in the visitor's language (see app/[locale]/layout.js).
// Next still needs a root not-found that draws its own <html>, since app/layout.js
// adds none. It would only show for a notFound() thrown by app/[locale]/layout.js
// itself, which dynamicParams = false rules out. It must stay static: Next renders
// it into every page, so reading the request here (as the real 404 does to find
// the language) would make every page dynamic. Hence the default language.
export default async function RootNotFound() {
  const t = await getTranslations({ locale: routing.defaultLocale, namespace: 'notFound' })
  return (
    <html lang={routing.defaultLocale} data-bs-theme="dark">
      <head><ViewTransitionGuard /></head>
      <body style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', textAlign: 'center' }}>
        <main>
          <h1 style={{ fontFamily: 'var(--font-heading)' }}>{t('title')}</h1>
          <p style={{ color: 'var(--color-text-muted)' }}>{t('text')}</p>
          <a href="/" className="btn btn-gold px-4">{t('home')}</a>
        </main>
      </body>
    </html>
  )
}
