import { routing, localeNames } from '@/i18n/routing'
import en from '@/messages/en.json'
import hi from '@/messages/hi.json'
import bn from '@/messages/bn.json'
import { localePath } from '@/lib/site'

// One web app manifest per language: /manifests/en.webmanifest, /hi…, /bn…
// All share the same `id`, so the browser treats them as one app; the language
// you install from decides the app's name, start page and shortcuts.
export const dynamic = 'force-static'
const messages = { en, hi, bn }

export function generateStaticParams() {
  return routing.locales.map((l) => ({ file: `${l}.webmanifest` }))
}

// 96px glyph icons, so the long-press menu tells the three shortcuts apart.
const scIcon = (name) => [{ src: `/icons/sc-${name}-96.png`, sizes: '96x96', type: 'image/png', purpose: 'any' }]

const shot = (locale, name, sizes, form_factor, label) => ({
  src: `/screenshots/${locale}-${name}.webp`, sizes, type: 'image/webp', form_factor, label,
})

export async function GET(_req, { params }) {
  const { file } = await params
  const locale = file.replace(/\.webmanifest$/, '')
  if (!routing.locales.includes(locale)) return new Response('Not found', { status: 404 })
  const t = messages[locale].pwa
  const home = localePath(locale, '')
  const url = (p) => localePath(locale, p)

  const manifest = {
    id: '/',
    name: t.name,
    short_name: t.shortName,
    description: t.description,
    lang: locale,
    dir: 'ltr',
    start_url: `${home}?source=pwa`,
    scope: '/',
    display: 'standalone',
    // Desktop: the navbar becomes the title bar (styled in globals.css). Others fall back.
    display_override: ['window-controls-overlay', 'standalone'],
    orientation: 'any',
    background_color: '#0d0221',
    theme_color: '#0d0221',
    categories: ['lifestyle', 'entertainment', 'education'],
    // A launch (home-screen icon, shortcut, captured link) reuses the open app window
    // instead of opening a second one. focus-existing, not navigate-existing: the page
    // decides (components/LaunchHandler.js) and keeps anything half-typed.
    launch_handler: { client_mode: ['focus-existing', 'auto'] },
    // The Play Store app (android/). Kept false so the web app stays installable;
    // InstallPrompt hides its banner when the Android app is already installed.
    prefer_related_applications: false,
    related_applications: [
      { platform: 'play', id: 'app.zodiacsign.twa', url: 'https://play.google.com/store/apps/details?id=app.zodiacsign.twa' },
    ],
    icons: [
      { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/icons/maskable-192.png', sizes: '192x192', type: 'image/png', purpose: 'maskable' },
      { src: '/icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
    screenshots: [
      shot(locale, 'home', '824x1830', 'narrow', t.shotHome),
      shot(locale, 'horoscope', '824x1830', 'narrow', t.shotHoroscope),
      shot(locale, 'sign', '824x1830', 'narrow', t.shotSign),
      shot(locale, 'wide', '1920x1080', 'wide', t.shotWide),
    ],
    shortcuts: [
      { name: t.scToday, short_name: t.scToday, description: t.scTodayDesc, url: `${url('/today')}?source=pwa-shortcut`, icons: scIcon('today') },
      { name: t.scHoroscope, short_name: t.scHoroscope, description: t.scHoroscopeDesc, url: `${url('/horoscope')}?source=pwa-shortcut`, icons: scIcon('horoscope') },
      { name: t.scCompat, short_name: t.scCompat, description: t.scCompatDesc, url: `${url('/compatibility')}?source=pwa-shortcut`, icons: scIcon('compat') },
    ],
  }
  return new Response(JSON.stringify(manifest, null, 2), {
    headers: { 'Content-Type': 'application/manifest+json; charset=utf-8', 'Cache-Control': 'public, max-age=3600' },
  })
}
