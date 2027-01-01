// SERVER ONLY: the yearly texts of one language (content/yearly/<locale>.js) and whether
// that language is ready to be indexed (READY = true and every text filled). A language
// that is not ready still builds (so pages can be reviewed) but is noindex, out of the
// sitemap and out of the other languages' hreflang lists.
import en, { READY as enReady } from '@/content/yearly/en'
import hi, { READY as hiReady } from '@/content/yearly/hi'
import bn, { READY as bnReady } from '@/content/yearly/bn'
import { complete } from './schemaWalk'

const TEXT = { en, hi, bn }
const FLAG = { en: enReady, hi: hiReady, bn: bnReady }
const ready = new Map()

export const yearlyText = (locale) => TEXT[locale] || TEXT.en
export function yearlyReady(locale) {
  if (!ready.has(locale)) ready.set(locale, FLAG[locale] === true && complete(TEXT[locale]))
  return ready.get(locale)
}
export const readyLocales = () => Object.keys(TEXT).filter(yearlyReady)
