import { NextResponse } from 'next/server'
import createMiddleware from 'next-intl/middleware'
import { routing } from './i18n/routing'
import { SIGN_SLUGS } from './lib/signSlugs'
import { CANONICAL_ORIGIN, MOVED_COOKIE, isCanonicalHost } from './lib/move/host'
import { SKY_SLUGS } from './lib/sky/explainers'
import { isCrawler } from './lib/move/crawler'
import { isYear, isSlug } from './lib/yearly/years'
import { markOldApp } from './lib/pwa/oldAppMark'

const intl = createMiddleware(routing)
const prefixed = new RegExp(`^/(${routing.locales.join('|')})(?=/|$)`)
// Set for a few seconds by lib/pwa/update.js before an update reload of an English
// (unprefixed) page, so the reload stays English whatever another window left in NEXT_LOCALE.
const KEEP_LOCALE_COOKIE = 'zs-keep-locale'
// The requested path, for the 404 page only (read by app/global-not-found.js).
const PATH_HEADER = 'x-zs-path'
// The twelve /signs/<slug> pages (lib/zodiacData.js checks its list against this one).
const signSlugs = new Set(SIGN_SLUGS)
const signPage = new RegExp(`^/(?:${routing.locales.join('|')})/signs/([^/]+)/?$`)
// The same for the sky explainers (/sky/<slug>, lib/sky/explainers.js).
const skySlugs = new Set(SKY_SLUGS)
const skyPage = new RegExp(`^/(?:${routing.locales.join('|')})/sky/([^/]+)/?$`)
// The yearly forecast (/horoscope/<year>[/<slug>], /rashifal/<year>[/<slug>]; lib/yearly/years.js).
const yearlyPage = new RegExp(`^/(?:${routing.locales.join('|')})/(?:horoscope|rashifal)/([^/]+)(?:/([^/]+))?/?$`)
const badYearly = (m) => m && (!isYear(m[1]) || (m[2] !== undefined && !isSlug(m[2])))

// Old addresses (docs/MOVE.md): search engines and link previews, and visitors whose data has
// already moved (the zs_moved cookie), go to the same page on the canonical address. Pages
// only: /api (the push cron calls the old address), /_next, the service worker, manifests,
// icons and every other file never get here (see config.matcher) or are let through below,
// and /offline stays, because the old address's service worker precaches it.
// Crawlers: lib/move/crawler.js (by name, never a bare "bot" inside a phone model's name).
const OFFLINE = new RegExp(`^(?:/(?:${routing.locales.join('|')}))?/offline/?$`)
function movedAway(request) {
  if (request.method !== 'GET' && request.method !== 'HEAD') return null
  if (isCanonicalHost(request.headers.get('host'))) return null
  const { pathname, search, searchParams } = request.nextUrl
  if (/^\/(?:api|_next|_vercel)(?:\/|$)/.test(pathname) || /\.[^/]*$/.test(pathname) || OFFLINE.test(pathname)) return null
  const ua = request.headers.get('user-agent') || ''
  const crawler = isCrawler(ua)
  // ?move=1: the canonical address's "bring them from the old address" link, so the card can show again.
  if (!crawler && (!request.cookies.has(MOVED_COOKIE) || searchParams.has('move'))) return null
  // An app launch (?source=pwa…) gets ?via=old, so the canonical address knows it is the old app
  // (lib/pwa/oldApp.js) whatever that app's out-of-scope view reports as its display mode.
  return NextResponse.redirect(new URL(`${pathname}${markOldApp(search)}`, CANONICAL_ORIGIN), 308)
}

export default function middleware(request) {
  const moved = movedAway(request)
  if (moved) return moved
  // The service worker precaches /offline once and shows it for every page that
  // can't load. It carries all three languages and picks one from the address
  // bar, so it must not follow the language cookie or Accept-Language (that made
  // the stored copy whatever language the visitor had at install time).
  if (request.nextUrl.pathname === '/offline') {
    return NextResponse.rewrite(new URL(`/${routing.defaultLocale}/offline`, request.url))
  }
  const match = request.nextUrl.pathname.match(prefixed)
  const isPage = (request.headers.get('accept') || '').includes('text/html') && !request.headers.get('rsc')
  const keep = !match && isPage && request.cookies.has(KEEP_LOCALE_COOKIE)
  // Only this request sees the default language; the stored cookie is left as it is.
  if (keep) request.cookies.set('NEXT_LOCALE', routing.defaultLocale)
  const response = intl(request)
  if (keep) response.cookies.set(KEEP_LOCALE_COOKIE, '', { path: '/', maxAge: 0 })
  // Unknown pages get their 404 before rendering (dynamicParams = false), but Next
  // checks that against the address as typed, not the rewritten one: an English
  // /signs/xyz (rewritten to /en/signs/xyz) would render the page and fail there,
  // which only the browser can draw. Point it at an address no page has instead
  // (_-prefixed folders are private in app/, so nothing can ever match it).
  const rewrite = response.headers.get('x-middleware-rewrite')
  if (rewrite) {
    const target = new URL(rewrite, request.url)
    const sign = target.pathname.match(signPage)
    const sky = target.pathname.match(skyPage)
    if ((sign && !signSlugs.has(sign[1])) || (sky && !skySlugs.has(sky[1])) || badYearly(target.pathname.match(yearlyPage))) {
      target.pathname = `/${routing.defaultLocale}/_404`
      response.headers.set('x-middleware-rewrite', target.toString())
    }
  }
  // The 404 page (app/global-not-found.js) guesses what a bad address meant
  // ("Did you mean Leo?"), so it needs the path as typed, which Next does not
  // pass on. next-intl already replaces the request headers (that is how the page
  // learns the language), so add one to its list. A request header only: it is
  // never sent back, and no other page reads it, so static pages stay static.
  const overridden = response.headers.get('x-middleware-override-headers')
  if (overridden !== null) {
    response.headers.set('x-middleware-override-headers', overridden ? `${overridden},${PATH_HEADER}` : PATH_HEADER)
    response.headers.set(`x-middleware-request-${PATH_HEADER}`, request.nextUrl.pathname.slice(0, 300))
  }
  // A page asked for with an explicit language prefix (/en/…, /hi/…, /bn/…) is a
  // choice of language, so remember it. next-intl only does this for requests
  // the browser marks as documents, which misses pages fetched through the
  // service worker; the stale cookie then sent /en/panchang on to /bn/panchang.
  // Router fetches (RSC, prefetch) never ask for text/html, so they can't change it.
  if (match && isPage && request.cookies.get('NEXT_LOCALE')?.value !== match[1]) {
    response.cookies.set('NEXT_LOCALE', match[1], { path: '/', maxAge: 31536000, sameSite: 'lax' })
  }
  return response
}

export const config = {
  // Skip API routes, Next internals and any path with a file extension
  // (sw.js, manifest.json, sitemap.xml, robots.txt, images…).
  // Dotted paths under a language prefix still pass through, so a 404 for
  // /hi/old-page.html is drawn in Hindi (nothing in public/ lives under /hi or /bn).
  // Next reads this list as literal text, so it can't be built from routing.locales;
  // next.config.js stops the build if it doesn't name every non-default language.
  matcher: ['/((?!api|_next|_vercel|.*\\..*).*)', '/(hi|bn)/:path*'],
}
