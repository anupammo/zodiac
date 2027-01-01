/** @type {import('next').NextConfig} */

// ── Service worker caching ──────────────────────────────────────────────────
// These routes are checked BEFORE next-pwa's defaults. A route that reuses a
// default cacheName replaces that default ('apis', 'pages', 'pages-rsc').
// urlPattern functions are copied into sw.js as source text, so each one must
// be self-contained (no outside variables).
const WEEK = 7 * 24 * 60 * 60
const runtimeCaching = [
  // Personal data: never store /api/* responses (sign-in state, family data, exports).
  {
    urlPattern: ({ url, sameOrigin }) => sameOrigin && url.pathname.startsWith('/api/'),
    handler: 'NetworkOnly',
    method: 'GET',
    options: { cacheName: 'apis' },
  },
  {
    urlPattern: ({ url, sameOrigin }) => sameOrigin && url.pathname.startsWith('/api/'),
    handler: 'NetworkOnly',
    method: 'POST',
    options: { cacheName: 'apis' },
  },
  // Account screens always come from the network (offline they show /offline).
  {
    urlPattern: ({ url, sameOrigin }) => sameOrigin && /^\/(?:(?:hi|bn)\/)?account(?:\/|$)/.test(url.pathname),
    handler: 'NetworkOnly',
    options: { cacheName: 'account' },
  },
  // Client-side navigations (RSC payloads). Give up on a stalled network after 4 s.
  {
    urlPattern: ({ request, url, sameOrigin }) =>
      sameOrigin && request.headers.get('RSC') === '1' && !request.headers.get('Next-Router-Prefetch') && !url.pathname.startsWith('/api/'),
    handler: 'NetworkFirst',
    options: { cacheName: 'pages-rsc', networkTimeoutSeconds: 4, expiration: { maxEntries: 64, maxAgeSeconds: WEEK } },
  },
  // Web fonts: hashed file names, so a stored copy never goes stale. Replaces next-pwa's
  // default font rule (4 entries), which a Hindi or Bengali page alone would overflow.
  {
    urlPattern: ({ url, sameOrigin }) => sameOrigin && /\.woff2$/.test(url.pathname),
    handler: 'CacheFirst',
    options: { cacheName: 'static-font-assets', expiration: { maxEntries: 32, maxAgeSeconds: 365 * 24 * 60 * 60 } },
  },
  // Full page loads (and the offline warm-up fetches, which ask for text/html).
  // Same as the default 'pages' rule, but limited to HTML because it now runs
  // before the default image/font/script rules.
  {
    urlPattern: ({ request, url, sameOrigin }) =>
      sameOrigin && !url.pathname.startsWith('/api/') && request.headers.get('RSC') !== '1' &&
      (request.mode === 'navigate' || (request.headers.get('Accept') || '').includes('text/html')),
    handler: 'NetworkFirst',
    options: {
      cacheName: 'pages',
      networkTimeoutSeconds: 4,
      expiration: { maxEntries: 64, maxAgeSeconds: WEEK },
      // Installed app opens /?source=pwa; serve the cached page whatever the query string.
      matchOptions: { ignoreSearch: true },
    },
  },
]

const withPWA = require('@ducanh2912/next-pwa').default({
  dest: 'public',
  // next-pwa still creates window.workbox, but lib/pwa/update.js registerWorker() (called by
  // AppUpdate) registers it: Workbox's own register() throws where registration is blocked
  // or resolves to nothing (some privacy modes, Playwright's serviceWorkers: 'block').
  register: false,
  // next-pwa would reload the page on every 'online' event, throwing away
  // half-filled forms on flaky networks. AccountSync/FamilySync resync instead.
  reloadOnOnline: false,
  disable: process.env.NODE_ENV === 'development',
  fallbacks: {
    document: '/offline',
  },
  // Precache only what the app renders. Large artwork, store screenshots and
  // legacy icon sets stay on the server and load only when a page asks for them.
  publicExcludes: [
    '!noprecache/**/*',
    '!signs/*.png',
    '!planets/**/*',
    '!res/**/*',
    '!screenshot*',
    '!screenshots/**/*',
    // iOS launch images: read once by iOS at install, never by the service worker.
    '!splash/**/*',
    '!android-icon-*',
    '!apple-icon-*',
    '!ms-icon-*',
    '!maskable_icon*.png',
  ],
  // Keep pages the visitor opens via the in-app links (tab bar, menus) for offline use.
  cacheOnFrontEndNav: true,
  aggressiveFrontEndNavCaching: true,
  extendDefaultRuntimeCaching: true,
  workboxOptions: {
    maximumFileSizeToCacheInBytes: 300 * 1024,
    // A new worker waits until the page agrees (components/AppUpdate.js): taking over
    // a running page silently would delete the chunks it still needs. Workbox then
    // listens for { type: 'SKIP_WAITING' } instead. clientsClaim stays on (default).
    // (next-pwa v10 reads these from workboxOptions; a top-level skipWaiting is ignored.)
    skipWaiting: false,
    // Start the network request for a page while the worker boots.
    navigationPreload: true,
    // next-pwa's defaults, plus the .woff/.ttf font fallbacks: every browser with
    // service workers uses the .woff2 files, so the others would never render.
    // Fonts: only the Latin faces every page paints and the icon fonts are precached.
    // The Devanagari, Bengali, latin-ext, Cyrillic and Vietnamese subsets (~580 kB)
    // are cached when a page first uses them (the 'static-font-assets' rule above).
    // Asset names here are "static/media/…" (next-pwa's default pattern expects
    // "/_next/static/…" and so matched none of them).
    // polyfills-*.js is loaded with nomodule: browsers that run a service worker never ask for it.
    exclude: [/(?:^|\/)static\/media\/(?!(?:nunito|cinzel)-latin-\d|fa-)[^/]*\.woff2$/, /(?:^|\/)chunks\/polyfills-[^/]*\.js$/,
      /\.map$/, /^manifest.*\.js$/, /\.(?:woff|ttf)$/,
      // Server route handlers (api/**) get client chunk stubs the browser never asks for.
      /\/chunks\/app\/api\//],
    runtimeCaching,
  },
})
const withNextIntl = require('next-intl/plugin')('./i18n/request.js')

// middleware.js must also run for dotted paths under each language prefix, so a
// 404 for /hi/old-page.html is drawn in Hindi. Next reads the matcher as literal
// text, so it can't come from the locale list: check it here instead, at build.
{
  const { locales, defaultLocale } = require('./i18n/locales.json')
  const entry = `'/(${locales.filter((l) => l !== defaultLocale).join('|')})/:path*'`
  if (!require('fs').readFileSync(require('path').join(__dirname, 'middleware.js'), 'utf8').includes(entry)) {
    throw new Error(`middleware.js: config.matcher must include ${entry} (the languages in i18n/locales.json)`)
  }
}

// Content-Security-Policy ships as Report-Only first: violations show in the
// console but nothing is blocked. Switch to enforcing once it is clean.
const csp = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https://lh3.googleusercontent.com",
  "font-src 'self' data:",
  "connect-src 'self'",
  "worker-src 'self'",
  "manifest-src 'self'",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self' https://accounts.google.com",
  "object-src 'none'",
].join('; ')

const securityHeaders = [
  { key: 'Content-Security-Policy-Report-Only', value: csp },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  // Panchang's "Use my location" needs geolocation on this site.
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(self)' },
]
// Sign art and icons are not content-hashed: cache for a week, then revalidate.
const weekCache = [{ key: 'Cache-Control', value: 'public, max-age=604800, stale-while-revalidate=86400' }]

// Shown in About and Account and returned by /api/health: package version plus
// the short commit, and when this build was made.
const APP_VERSION = `${require('./package.json').version}+${(process.env.VERCEL_GIT_COMMIT_SHA || 'dev').slice(0, 7)}`
const BUILD_TIME = new Date().toISOString()
// The worker scripts must always be checked against the server, so updates reach open apps.
const noCache = [{ key: 'Cache-Control', value: 'no-cache, max-age=0, must-revalidate' }]

const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // Lets a second build run beside a running one (local checks only).
  distDir: process.env.NEXT_DIST_DIR || '.next',
  // One CSS chunk for the browser, so the cascade always follows import order
  // (Bootstrap, Font Awesome, then ours). Split chunks can be emitted in any order,
  // which once let Bootstrap's defaults override the theme.
  webpack(config, { isServer }) {
    // Lets the layout import a font file to preload it. Emitted under the same
    // name the CSS url() gives it, so the preload and the @font-face share one download.
    config.module.rules.push({
      test: /\.woff2$/,
      issuer: /\.[cm]?jsx?$/,
      type: 'asset/resource',
      generator: { filename: 'static/media/[name].[hash:8][ext]' },
    })
    if (!isServer && config.optimization?.splitChunks) {
      config.optimization.splitChunks.cacheGroups = {
        ...config.optimization.splitChunks.cacheGroups,
        styles: { name: 'styles', type: 'css/mini-extract', chunks: 'all', enforce: true, priority: 100 },
      }
    }
    return config
  },
  env: {
    NEXT_PUBLIC_APP_VERSION: APP_VERSION,
    NEXT_PUBLIC_BUILD_TIME: BUILD_TIME,
    // Show "Sign in with Google" only when the Google keys (or the local test login) are set.
    NEXT_PUBLIC_ACCOUNTS: (process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET) || (process.env.AUTH_TEST_LOGIN === '1' && !process.env.VERCEL) ? '1' : '',
  },
  images: {
    unoptimized: true,
  },
  // Next streams the metadata (title, manifest, icons, robots) of server-rendered
  // pages into <body> for browsers, and keeps it in <head> only for the user agents
  // this matches. Every page here is prerendered (metadata always in <head>) except
  // the 404, whose title, robots and manifest link must be in <head> too: match all.
  htmlLimitedBots: /.+/,
  experimental: {
    // app/global-not-found.js: the fully server-rendered 404 for every unknown URL,
    // in the visitor's language. A notFound() thrown mid-render only gets Next's bare
    // error document, so unknown URLs are routed here instead (see app/[locale]/layout.js).
    globalNotFound: true,
  },
  async headers() {
    return [
      { source: '/:path*', headers: securityHeaders },
      // Files only (a dot in the name): /signs/leo is a page that changes every day.
      { source: '/signs/:file(.+\\..+)', headers: weekCache },
      { source: '/icons/:file*', headers: weekCache },
      { source: '/splash/:file*', headers: weekCache },
      { source: '/sw.js', headers: noCache },
      { source: '/:worker(worker|swe-worker|fallback)-:hash.js', headers: noCache },
    ]
  },
  // Evergreen yearly entries for push links, app shortcuts and printed QR codes
  // (docs/YEARLY_2027.md "Evergreen"): a 307 to the current year's hub. Never linked from
  // pages and not in the sitemap. YEARLY_CURRENT must equal CURRENT in lib/yearly/years.js
  // (tests/unit/yearly-links.test.mjs checks it).
  async redirects() {
    const YEARLY_CURRENT = 2027
    return ['horoscope', 'rashifal'].flatMap((root) => [
      { source: `/${root}/yearly`, destination: `/${root}/${YEARLY_CURRENT}`, permanent: false },
      { source: `/:locale(hi|bn)/${root}/yearly`, destination: `/:locale/${root}/${YEARLY_CURRENT}`, permanent: false },
    ])
  },
  // Apps installed before per-language manifests still check /manifest.json for updates.
  async rewrites() {
    return [
      { source: '/manifest.json', destination: '/manifests/en.webmanifest' },
      { source: '/.well-known/assetlinks.json', destination: '/api/assetlinks' },
    ]
  },
}

module.exports = withPWA(withNextIntl(nextConfig))
