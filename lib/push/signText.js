// SERVER ONLY (lib/kit/sky.js imports astronomy-engine). Never import this from a client
// component; the kit test greps the client chunks for astronomy-engine.
//
// The morning notification for a sign subscriber (docs/PUSH.md "Sign reminders"): that sign's
// lucky colour, number and first "do" that fits, for the device's own local date, composed
// with the same kit composer the sign and horoscope pages use, so the opened page
// (/horoscope?sign=…&day=…) shows exactly the same values.
import en from '@/messages/en.json'
import hi from '@/messages/hi.json'
import bn from '@/messages/bn.json'
import { composeDay } from '@/lib/kit/compose'
import { poolsFor } from '@/lib/kit/pools'
import { factsAround } from '@/lib/kit/sky'
import { getSignBySlug } from '@/lib/zodiacData'
import { intlLocale } from '@/i18n/routing'
import { SIGN_SLUGS } from '@/lib/signSlugs'
import { localDay } from './policy'
import { signLine, colorInLine, SIGN_LINE_MAX } from './signLine'

const MESSAGES = { en, hi, bn }
const factsMemo = new Map()
const facts = (key) => {
  if (!factsMemo.has(key)) {
    if (factsMemo.size > 8) factsMemo.clear()
    factsMemo.set(key, factsAround(key))
  }
  return factsMemo.get(key)
}

// Test hook: replace the pools loader (e.g. one that throws) to check the fallbacks.
let poolsLoader = poolsFor
export function __setPools(fn) { poolsLoader = fn || poolsFor }

/** { title, body, key, doId } for a sign on the device's local date, or throws. */
export function composeSignMorning(slug, locale, tz, nowMs, { max = SIGN_LINE_MAX } = {}) {
  if (!SIGN_SLUGS.includes(slug)) throw new Error('invalid sign')
  const l = MESSAGES[locale] ? locale : 'en'
  const m = MESSAGES[l]
  const key = localDay(nowMs, tz || 'UTC').key
  const short = new Intl.DateTimeFormat(intlLocale(l), { day: 'numeric', month: 'short', timeZone: 'UTC' })
  const fmt = (k) => short.format(new Date(`${k}T12:00:00Z`))
  const day = composeDay(slug, key, poolsLoader(l), facts(key), fmt)
  const name = getSignBySlug(slug, l)?.name || slug
  const color = colorInLine(l, m.cosmic.colors[day.luck.color])
  const number = new Intl.NumberFormat(intlLocale(l), { useGrouping: false }).format(day.luck.number)
  const line = signLine({ m: m.reminders.sign, name, color, number, dos: day.do, max })
  return { ...line, key }
}

/**
 * Same, but never throws: a sign bug must never block a morning. Returns null (the
 * generic text is sent) and logs once per call. `memo` (Map) caches per send run.
 */
export function signMorning(slug, locale, tz, nowMs, memo = null) {
  const key = `${slug}|${locale}|${localDay(nowMs, tz || 'UTC').key}`
  if (memo?.has(key)) return memo.get(key)
  let out = null
  try { out = composeSignMorning(slug, locale, tz, nowMs) } catch (e) { console.error('push sign text failed', slug, e?.message) }
  memo?.set(key, out)
  return out
}
