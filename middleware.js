import { NextResponse } from 'next/server'
import createMiddleware from 'next-intl/middleware'
import { routing } from './i18n/routing'

const intl = createMiddleware(routing)
const prefixed = new RegExp(`^/(${routing.locales.join('|')})(?=/|$)`)
// Set for a few seconds by lib/pwa/update.js before an update reload of an English
// (unprefixed) page, so the reload stays English whatever another window left in NEXT_LOCALE.
const KEEP_LOCALE_COOKIE = 'zs-keep-locale'

export default function middleware(request) {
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
  matcher: ['/((?!api|_next|_vercel|.*\\..*).*)'],
}
