// The document every page is drawn in: <html lang>, font preloads, the nav, tab
// bar and app-wide providers. Used by app/[locale]/layout.js and by
// app/global-not-found.js, so a 404 looks and behaves like any other page.
// The stylesheets are imported by those two files, first, from app/site-styles.js.
import { NextIntlClientProvider } from 'next-intl'
import { getMessages, getTranslations } from 'next-intl/server'
import { pickMessages, DOCUMENT_NAMESPACES } from '@/i18n/clientNamespaces'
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
import MoveGate from '@/components/move/MoveGate'
import OldAppGate from '@/components/pwa/OldAppGate'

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

export async function localeMetadata(locale) {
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

// notFound: drawn for app/global-not-found.js (see PageChromeProvider).
export default async function LocaleDocument({ locale, notFound = false, children }) {
  const messages = await getMessages({ locale })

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
        <NextIntlClientProvider locale={locale} messages={pickMessages(messages, DOCUMENT_NAMESPACES)}>
          <AnnounceProvider>
          <PageChromeProvider notFound={notFound}>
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
            <Quiet><MoveGate /></Quiet>
            <Quiet><OldAppGate /></Quiet>
          </PageChromeProvider>
          </AnnounceProvider>
        </NextIntlClientProvider>
      </body>
    </html>
  )
}
