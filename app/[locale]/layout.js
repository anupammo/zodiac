// All site CSS, in cascade order (one shared list, see app/site-styles.js).
import '@/app/site-styles'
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
  // A guard only: dynamicParams = false already turns unknown languages away.
  if (!hasLocale(routing.locales, locale)) notFound()
  setRequestLocale(locale)
  return <LocaleDocument locale={locale}>{children}</LocaleDocument>
}
