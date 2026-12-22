// All site CSS, in cascade order (one shared list, see app/site-styles.js).
import '@/app/site-styles'
import { getLocale, getTranslations, setRequestLocale } from 'next-intl/server'
import { headers } from 'next/headers'
import LocaleDocument, { localeMetadata } from '@/components/LocaleDocument'
import LostPage from '@/components/lost/LostPage'
import { routing } from '@/i18n/routing'
import { lostHint } from '@/lib/lostHint'

export { viewport } from '@/components/LocaleDocument'

// Every URL that matches no page ends here (experimental.globalNotFound), outside
// any layout, with a 404 status. The middleware has already worked out the
// language (/hi/… → hi, unprefixed → the visitor's language or English; paths it
// skips → English), so this draws the same document as app/[locale]/layout.js.
// Only this page reads the request, so the rest of the site stays static: the
// language, and the path as typed (x-zs-path, set by the middleware) for a
// "Did you mean …?" guess. Paths the middleware skips get no guess.
export async function generateMetadata() {
  const locale = await getLocale()
  const t = await getTranslations({ locale, namespace: 'meta' })
  // No canonical, alternates or social cards: those describe the home page.
  const { applicationName, manifest, metadataBase, formatDetection, appleWebApp, icons } = await localeMetadata(locale)
  return {
    applicationName, manifest, metadataBase, formatDetection, appleWebApp, icons,
    title: `${t('notFoundTitle')} | ZodiacSign`,
    robots: { index: false, follow: true },
  }
}

export default async function GlobalNotFound() {
  const locale = await getLocale()
  setRequestLocale(locale)
  const hint = lostHint((await headers()).get('x-zs-path'), routing.locales)
  return <LocaleDocument locale={locale} notFound><LostPage locale={locale} hint={hint} /></LocaleDocument>
}
