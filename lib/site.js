import { routing } from '@/i18n/routing'

// Set NEXT_PUBLIC_SITE_URL in Vercel when the brand domain is live; everything
// (canonical links, sitemap, robots, share links, OG images) follows it.
export const DEFAULT_SITE_URL = 'https://zodiac-ruddy.vercel.app'
export const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || DEFAULT_SITE_URL).trim().replace(/\/+$/, '')

// Shown on About, Privacy and Terms once NEXT_PUBLIC_SUPPORT_EMAIL is set.
export const supportEmail = (process.env.NEXT_PUBLIC_SUPPORT_EMAIL || '').trim()

// URL path for a page in a given locale (English has no prefix).
export function localePath(locale, path = '') {
  const clean = path === '/' ? '' : path
  return locale === routing.defaultLocale ? clean || '/' : `/${locale}${clean}`
}

// canonical + hreflang alternates for page metadata.
export function alternatesFor(locale, path = '') {
  const languages = Object.fromEntries(routing.locales.map((l) => [l, localePath(l, path)]))
  languages['x-default'] = localePath(routing.defaultLocale, path)
  return { canonical: localePath(locale, path), languages }
}
