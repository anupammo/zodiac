// The yearly forecast's years and addresses (docs/YEARLY_2027.md "Routes"). Light (no
// astronomy, no texts): safe for the middleware, the sitemap and client components.
//
//   Western (tropical, sun sign):  /horoscope/<year>        /horoscope/<year>/<slug>
//   Vedic (sidereal, rashi):       /rashifal/<year>         /rashifal/<year>/<slug>
//   with /hi and /bn prefixes as everywhere (localePrefix 'as-needed'); slugs are the
//   twelve English slugs of lib/signSlugs.js in every language and both systems.
//
// A new year is one more entry in YEARS (its pages are built next to the old ones, which
// stay up); CURRENT moves on 1 December of the year before, when the coming year's pages
// are linked from the home page, /signs/<slug> and the footer.
import { SIGN_SLUGS } from '@/lib/signSlugs'

export const YEARS = [2027]
export const CURRENT = 2027
export const SYSTEM_ROOT = { western: '/horoscope', vedic: '/rashifal' }

export const hubPath = (system, year = CURRENT) => `${SYSTEM_ROOT[system]}/${year}`
export const signPath = (system, slug, year = CURRENT) => `${hubPath(system, year)}/${slug}`
export const isYear = (y) => YEARS.includes(Number(y)) && /^\d{4}$/.test(String(y))
export const isSlug = (s) => SIGN_SLUGS.includes(s)
/** The other system's page for the same sign and year (pages link the two). */
export const otherSystem = (system) => (system === 'vedic' ? 'western' : 'vedic')
