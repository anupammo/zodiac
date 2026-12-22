import { defineRouting } from 'next-intl/routing'
// A JSON file so next.config.js can read the list too (it checks the middleware matcher).
import config from './locales.json'

export const locales = config.locales
export const localeNames = { en: 'English', hi: 'हिन्दी', bn: 'বাংলা' }
// Short form for the header's language button.
export const localeShort = { en: 'EN', hi: 'हि', bn: 'বা' }
// BCP 47 / Open Graph locale for each language.
export const ogLocales = { en: 'en_US', hi: 'hi_IN', bn: 'bn_IN' }

export const routing = defineRouting({
  locales,
  defaultLocale: config.defaultLocale,
  // English keeps today's URLs (/signs/leo); other languages get a prefix (/hi/signs/leo).
  localePrefix: 'as-needed',
})

// Locale for Intl formatters: Indian English (day before month) and the -IN regional forms.
export const intlLocale = (l) => ({ en: 'en-IN', hi: 'hi-IN', bn: 'bn-IN' })[l] || l

// Clock times. Hindi and Bengali name the part of the day in their own words
// (सुबह 7:00, ৭:০০ সকাল) instead of a Latin am/pm.
export const timeOptions = (l) => (l === 'hi' || l === 'bn' ? { hour: 'numeric', minute: '2-digit', dayPeriod: 'short' } : { hour: 'numeric', minute: '2-digit' })
