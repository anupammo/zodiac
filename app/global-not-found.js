// Vendor CSS first (purged of unused rules at build time), then the app's own.
import 'bootstrap/dist/css/bootstrap.min.css'
import '@fortawesome/fontawesome-free/css/all.min.css'
import '@/app/globals.css'
// Fonts are self-hosted (Fontsource), so there is no render-blocking request to
// Google. Each file is split by unicode range: a page downloads only the scripts
// it actually shows (Latin, Devanagari, Bengali).
import '@fontsource/cinzel/400.css'
import '@fontsource/cinzel/600.css'
import '@fontsource/cinzel/700.css'
import '@fontsource/nunito/300.css'
import '@fontsource/nunito/400.css'
import '@fontsource/nunito/600.css'
import '@fontsource/nunito/700.css'
import '@fontsource/noto-sans-devanagari/400.css'
import '@fontsource/noto-sans-devanagari/600.css'
import '@fontsource/noto-sans-devanagari/700.css'
import '@fontsource/noto-sans-bengali/400.css'
import '@fontsource/noto-sans-bengali/600.css'
import '@fontsource/noto-sans-bengali/700.css'
import { getLocale, getTranslations, setRequestLocale } from 'next-intl/server'
import LocaleDocument, { localeMetadata } from '@/components/LocaleDocument'
import NotFound from './[locale]/not-found'

export { viewport } from '@/components/LocaleDocument'

// Every URL that matches no page ends here (experimental.globalNotFound), outside
// any layout, with a 404 status. The middleware has already worked out the
// language (/hi/… → hi, unprefixed → the visitor's language or English; paths it
// skips → English), so this draws the same document as app/[locale]/layout.js.
// Only this page reads the request, so the rest of the site stays static.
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
  return <LocaleDocument locale={locale}><NotFound /></LocaleDocument>
}
