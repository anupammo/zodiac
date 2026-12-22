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
import { notFound } from 'next/navigation'
import { hasLocale } from 'next-intl'
import { setRequestLocale } from 'next-intl/server'
import { routing } from '@/i18n/routing'
import LocaleDocument, { localeMetadata } from '@/components/LocaleDocument'

export { viewport } from '@/components/LocaleDocument'

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }))
}

// Only the generated languages exist (here and in every page below). Any other
// first segment, /xx/… or /robots-old.txt, is a 404 decided before rendering, so
// it gets the real server-rendered 404 page (app/global-not-found.js). A notFound()
// thrown while a page renders can only be drawn by the browser (Next serves its
// bare error document for it), so unknown URLs must never get that far.
export const dynamicParams = false

export async function generateMetadata({ params }) {
  const { locale } = await params
  return localeMetadata(locale)
}

export default async function LocaleLayout({ children, params }) {
  const { locale } = await params
  if (!hasLocale(routing.locales, locale)) notFound()
  setRequestLocale(locale)
  return <LocaleDocument locale={locale}>{children}</LocaleDocument>
}
