// Formatting for the sign kit, by the page's language. No 'use client' and no state:
// works in server components and in client ones.
import { useLocale } from 'next-intl'
import { intlLocale, timeOptions } from '@/i18n/routing'
import { SIGNS } from '@/lib/cosmic/data'
import { getSignBySlug } from '@/lib/zodiacData'

const utcNoon = (key) => { const [y, m, d] = key.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d, 12)) }

export function kitFmt(locale) {
  const L = intlLocale(locale)
  const short = new Intl.DateTimeFormat(L, { day: 'numeric', month: 'short', timeZone: 'UTC' })
  const long = new Intl.DateTimeFormat(L, { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' })
  const time = new Intl.DateTimeFormat(L, { ...timeOptions(locale), timeZone: 'UTC' })
  const month = new Intl.DateTimeFormat(L, { month: 'long', timeZone: 'UTC' })
  const monthYear = new Intl.DateTimeFormat(L, { month: 'long', year: 'numeric', timeZone: 'UTC' })
  const weekday = new Intl.DateTimeFormat(L, { weekday: 'long', timeZone: 'UTC' })
  const num = new Intl.NumberFormat(L, { useGrouping: false })
  return {
    date: (key) => short.format(utcNoon(key)),
    longDate: (key) => long.format(utcNoon(key)),
    // 'HH:MM' clock text, shown in the language's own style.
    time: (hm) => { const [h, m] = hm.split(':').map(Number); return time.format(new Date(Date.UTC(2001, 0, 1, h, m))) },
    range: (r) => (r ? `${time.format(new Date(Date.UTC(2001, 0, 1, ...r.start.split(':').map(Number))))} – ${time.format(new Date(Date.UTC(2001, 0, 1, ...r.end.split(':').map(Number))))}` : ''),
    month: (m) => month.format(new Date(Date.UTC(2001, m, 15))),
    monthYear: (key) => monthYear.format(utcNoon(`${key}-15`)),
    // Weekday name of 0 = Sunday (2001-01-07 was a Sunday).
    weekday: (dow) => weekday.format(new Date(Date.UTC(2001, 0, 7 + dow, 12))),
    num: (n) => num.format(n),
    signName: (i) => getSignBySlug(SIGNS[i], locale)?.name || SIGNS[i],
  }
}

export function useKitFmt() {
  return kitFmt(useLocale())
}
