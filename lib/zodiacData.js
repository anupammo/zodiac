// Sign data with the full translated texts (content/signs/<locale>.json), for server
// components and routes: it bundles every language's texts, so client components use
// lib/signs.js (facts and names only) instead. Facts and date ranges live there.
import en from '@/content/signs/en.json'
import hi from '@/content/signs/hi.json'
import bn from '@/content/signs/bn.json'
import { signFacts, defaultLocale, signRanges, formatRange, getAllSlugs } from '@/lib/signs'

const content = { en, hi, bn }
export { defaultLocale, signRanges, formatRange, getAllSlugs }

function build(slug, locale) {
  const facts = signFacts(slug, locale)
  if (!facts) return null
  const text = (content[locale] || content[defaultLocale])[slug]
  return { ...facts, ...text, image: facts.image, dates: facts.dates }
}

export const getSignBySlug = (slug, locale = defaultLocale) => build(slug, locale)
export const getAllSigns = (locale = defaultLocale) => getAllSlugs().map((slug) => build(slug, locale))
