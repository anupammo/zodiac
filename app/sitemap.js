import { getAllSlugs } from '@/lib/zodiacData'
import { routing } from '@/i18n/routing'
import { pageDates, absoluteUrl } from '@/lib/seo'
import { SKY_SLUGS, EXPLAINERS } from '@/lib/sky/explainers'
import { YEARS, hubPath, signPath } from '@/lib/yearly/years'
import { yearlyReady } from '@/lib/yearly/content'

// One entry per page per language: address, date and priority. The date matches
// the page's dateModified in JSON-LD. Translations (hreflang) are in each page's
// <head>; listing them here too makes browsers show the file as plain text.
export default function sitemap() {
  const pages = [
    { path: '', page: 'home', priority: 1 },
    { path: '/signs', page: 'signs', priority: 0.8 },
    { path: '/horoscope', page: 'horoscope', priority: 0.9 },
    { path: '/compatibility', page: 'compatibility', priority: 0.8 },
    { path: '/panchang', page: 'panchang', priority: 0.9 },
    { path: '/kundli', page: 'kundli', priority: 0.8 },
    { path: '/eclipse', page: 'eclipse', priority: 0.7 },
    { path: '/explore', page: 'explore', priority: 0.6 },
    ...SKY_SLUGS.map((slug) => ({ path: `/sky/${slug}`, page: 'sky', own: EXPLAINERS[slug], priority: 0.7 })),
    ...getAllSlugs().map((slug) => ({ path: `/signs/${slug}`, page: 'sign', priority: 0.9 })),
    // The yearly forecast, only in languages whose texts are complete (lib/yearly/content.js).
    ...YEARS.flatMap((y) => ['western', 'vedic'].flatMap((sys) => [
      { path: hubPath(sys, y), page: 'yearly', priority: 0.9, only: yearlyReady },
      ...getAllSlugs().map((slug) => ({ path: signPath(sys, slug, y), page: 'yearly', priority: 0.9, only: yearlyReady })),
    ])),
    { path: '/about', page: 'about', priority: 0.4 },
    { path: '/privacy', page: 'privacy', priority: 0.2 },
    { path: '/terms', page: 'terms', priority: 0.2 },
  ]

  return pages.flatMap(({ path, page, own, priority, only }) =>
    routing.locales.filter((l) => !only || only(l)).map((locale) => ({
      url: absoluteUrl(locale, path),
      lastModified: pageDates(page, locale, undefined, own).modified.slice(0, 10),
      priority,
    }))
  )
}
