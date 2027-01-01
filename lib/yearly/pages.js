// SERVER / BUILD ONLY: everything the yearly routes render, computed at build time
// (the pages are SSG: generateStaticParams + dynamicParams = false, no revalidate).
import { signYear, skyYear } from './facts'
import { planSign, composeSign, composeCard, composeSky, yearlyFmt } from './compose'
import { yearlyText, yearlyReady, readyLocales } from './content'
import { YEARS, hubPath, signPath } from './years'
import { SIGN_SLUGS } from '@/lib/signSlugs'
import { buildMetadata } from '@/lib/seo'
import { siteUrl, localePath } from '@/lib/site'
import { routing } from '@/i18n/routing'

export const yearParams = () => YEARS.map((year) => ({ year: String(year) }))
export const signParams = () => YEARS.flatMap((year) => SIGN_SLUGS.map((slug) => ({ year: String(year), slug })))

export function signModel(locale, system, year, slug) {
  const t = yearlyText(locale)
  const fmt = yearlyFmt(locale, Number(year))
  const sy = signYear(Number(year), system, slug)
  return { page: composeSign(sy, planSign(sy), t, fmt), t, fmt, ready: yearlyReady(locale) }
}

export function hubModel(locale, system, year) {
  const t = yearlyText(locale)
  const fmt = yearlyFmt(locale, Number(year))
  const cards = Object.fromEntries(['western', 'vedic'].map((sys) => [sys, SIGN_SLUGS.map((slug) => composeCard(signYear(Number(year), sys, slug), t, fmt))]))
  return { cards, sky: composeSky(skyYear(Number(year), system), t, fmt), t, fmt, ready: yearlyReady(locale) }
}

// hreflang only between ready languages (x-default: English when it is ready).
function alternates(locale, path) {
  const langs = readyLocales()
  const languages = Object.fromEntries(langs.map((l) => [l, localePath(l, path)]))
  if (langs.includes(routing.defaultLocale)) languages['x-default'] = localePath(routing.defaultLocale, path)
  return { canonical: localePath(locale, path), languages }
}

/** Metadata of a yearly page: the usual helper, yearly hreflang, and noindex until the language is ready. */
export function yearlyMetadata({ locale, path, title, description, image, imageAlt, type = 'article' }) {
  const m = buildMetadata({ locale, path, page: 'yearly', type, title, description, image: `${siteUrl}${image}`, imageAlt })
  return { ...m, alternates: alternates(locale, path), ...(yearlyReady(locale) ? {} : { robots: { index: false, follow: true } }) }
}

export const ogPath = (system, year, slug) => `/og/${system === 'vedic' ? 'rashifal' : 'horoscope'}-${year}${slug ? `-${slug}` : ''}.png`
export { hubPath, signPath }
