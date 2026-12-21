import { intlLocale } from '@/i18n/routing'

// Set in next.config.js at build time: "<package version>+<short commit>" and an ISO date.
export const APP_VERSION = process.env.NEXT_PUBLIC_APP_VERSION || 'dev'
export const BUILD_TIME = process.env.NEXT_PUBLIC_BUILD_TIME || ''

/** The build date for this language, e.g. "21 Dec 2026". UTC, so server and browser agree. */
export function buildDate(locale) {
  const d = new Date(BUILD_TIME)
  if (Number.isNaN(d.getTime())) return ''
  try { return new Intl.DateTimeFormat(intlLocale(locale), { dateStyle: 'medium', timeZone: 'UTC' }).format(d) } catch { return BUILD_TIME.slice(0, 10) }
}
