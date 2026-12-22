// Vendor CSS first (purged of unused rules at build time), then the app's own.
import 'bootstrap/dist/css/bootstrap.min.css'
import '@fortawesome/fontawesome-free/css/all.min.css'
import '../globals.css'
import { notFound } from 'next/navigation'
import { NextIntlClientProvider, hasLocale } from 'next-intl'
import { getMessages, getTranslations, setRequestLocale } from 'next-intl/server'
import { routing } from '@/i18n/routing'
import { pickMessages } from '@/i18n/clientNamespaces'
import { siteUrl, alternatesFor } from '@/lib/site'
import { buildMetadata } from '@/lib/seo'
import { startupImages } from '@/lib/pwa/splash'
import Navbar from '@/components/Navbar'
import Footer from '@/components/Footer'
import SiteFooter from '@/components/SiteFooter'
import LocaleCookieSync from '@/components/LocaleCookieSync'
import { AnnounceProvider } from '@/components/LiveRegion'
import { PageChromeProvider } from '@/components/PageChrome'
import InstallPrompt from '@/components/InstallPrompt'
import OfflineWarm from '@/components/OfflineWarm'
import TabBar from '@/components/TabBar'
import StatusSync from '@/components/wellness/StatusSync'
import PushPresence from '@/components/wellness/PushPresence'
import FamilySync from '@/components/wellness/FamilySync'
import AccountSync from '@/components/account/AccountSync'
import Growth from '@/components/Growth'
import ErrorReporter, { Quiet } from '@/components/ErrorReporter'
import AppUpdate from '@/components/AppUpdate'
import NetworkStatus from '@/components/NetworkStatus'
import LaunchHandler from '@/components/LaunchHandler'
import ViewTransitionGuard from '@/components/ViewTransitionGuard'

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
// The two Latin faces the first screen needs (body text and the wordmark), so
// they arrive with the HTML instead of after the CSS. Same hashed files the
// stylesheets point to (see the woff2 rule in next.config.js).
import nunitoLatin400 from '@fontsource/nunito/files/nunito-latin-400-normal.woff2'
import nunitoLatin600 from '@fontsource/nunito/files/nunito-latin-600-normal.woff2'
import cinzelLatin700 from '@fontsource/cinzel/files/cinzel-latin-700-normal.woff2'
import devanagari400 from '@fontsource/noto-sans-devanagari/files/noto-sans-devanagari-devanagari-400-normal.woff2'
import devanagari700 from '@fontsource/noto-sans-devanagari/files/noto-sans-devanagari-devanagari-700-normal.woff2'
import bengali400 from '@fontsource/noto-sans-bengali/files/noto-sans-bengali-bengali-400-normal.woff2'
import bengali700 from '@fontsource/noto-sans-bengali/files/noto-sans-bengali-bengali-700-normal.woff2'

// Preloaded per language: the faces the first screen actually paints. Hindi and
// Bengali pages set body text and headings in Noto, so Latin Nunito can wait there;
// the Cinzel wordmark is on every page.
const PRELOAD = {
  en: [nunitoLatin400, nunitoLatin600, cinzelLatin700],
  hi: [devanagari400, devanagari700, cinzelLatin700],
  bn: [bengali400, bengali700, cinzelLatin700],
}

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }))
}

export async function generateMetadata({ params }) {
  const { locale } = await params
  const t = await getTranslations({ locale, namespace: 'meta' })
  // Pages override these; they cover any page that sets no metadata of its own.
  const { openGraph, twitter } = buildMetadata({ locale, title: t('ogTitle'), absoluteTitle: true, description: t('ogDescription') })
  const defaults = { openGraph, twitter }
  return {
  applicationName: 'ZodiacSign',
  title: {
    default: t('defaultTitle'),
    template: '%s | ZodiacSign',
  },
  description: t('description'),
  robots: { index: true, follow: true, 'max-image-preview': 'large', 'max-snippet': -1 },
  authors: [{ name: 'ZodiacSign' }],
  creator: 'ZodiacSign',
  publisher: 'ZodiacSign',
  manifest: `/manifests/${locale}.webmanifest`,
  metadataBase: new URL(siteUrl),
  alternates: alternatesFor(locale, ''),
  formatDetection: {
    telephone: false,
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: 'ZodiacSign',
    // Dark launch screens for iOS home-screen launches (otherwise a white flash).
    startupImage: startupImages(),
  },
  icons: {
    icon: [
      { url: '/favicon-16x16.png', sizes: '16x16', type: 'image/png' },
      { url: '/favicon-32x32.png', sizes: '32x32', type: 'image/png' },
      { url: '/favicon-96x96.png', sizes: '96x96', type: 'image/png' },
      { url: '/android-icon-192x192.png', sizes: '192x192', type: 'image/png' },
    ],
    apple: [{ url: '/icons/apple-touch-icon.png', sizes: '180x180', type: 'image/png' }],
  },
  ...defaults,
  }
}

export const viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  colorScheme: 'dark',
  // Dark only: one status-bar colour that matches the page background.
  themeColor: '#0d0221',
}

export default async function LocaleLayout({ children, params }) {
  const { locale } = await params
  if (!hasLocale(routing.locales, locale)) notFound()
  setRequestLocale(locale)
  const messages = await getMessages()

  return (
    <html lang={locale} data-bs-theme="dark" suppressHydrationWarning>
      <head>
        <ViewTransitionGuard />
        {(PRELOAD[locale] || PRELOAD.en).map((href) => <link key={href} rel="preload" href={href} as="font" type="font/woff2" crossOrigin="anonymous" />)}
        <meta name="msapplication-TileColor" content="#0d0221" />
        <meta name="msapplication-TileImage" content="/ms-icon-144x144.png" />
        {/* Next emits only mobile-web-app-capable; iOS still reads this one for launch images. */}
        <meta name="apple-mobile-web-app-capable" content="yes" />
      </head>
      <body>
        <NextIntlClientProvider locale={locale} messages={pickMessages(messages)}>
          <AnnounceProvider>
          <PageChromeProvider>
            <LocaleCookieSync />
            <a href="#main" className="skip-link">{messages.nav.skip}</a>
            <header>
              <Navbar />
            </header>
            <main id="main" tabIndex={-1}>{children}</main>
            <SiteFooter><Footer /></SiteFooter>
            <TabBar />
            <Quiet><StatusSync /></Quiet>
            <Quiet><PushPresence /></Quiet>
            <Quiet><FamilySync /></Quiet>
            <Quiet><AccountSync /></Quiet>
            <Quiet><Growth /></Quiet>
            <ErrorReporter />
            <Quiet><InstallPrompt /></Quiet>
            <Quiet><OfflineWarm /></Quiet>
            <Quiet><NetworkStatus /></Quiet>
            <Quiet><AppUpdate /></Quiet>
            <Quiet><LaunchHandler /></Quiet>
          </PageChromeProvider>
          </AnnounceProvider>
        </NextIntlClientProvider>
      </body>
    </html>
  )
}
