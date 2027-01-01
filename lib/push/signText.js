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
import { getSignBySlug } from '@/lib/signs'
import { intlLocale } from '@/i18n/routing'
import { SIGN_SLUGS } from '@/lib/signSlugs'
import { localDay } from './policy'
import { signLine, colorInLine, SIGN_LINE_MAX } from './signLine'
import { signYear } from '@/lib/yearly/facts'
import { planSign } from '@/lib/yearly/compose'
import { yearlyText, yearlyReady } from '@/lib/yearly/content'
import { YEARS } from '@/lib/yearly/years'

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

// Test hook: the yearly texts and readiness of a language (default: content/yearly).
let yearly = (l) => (yearlyReady(l) ? yearlyText(l) : null)
export function __setYearly(fn) { yearly = fn || ((l) => (yearlyReady(l) ? yearlyText(l) : null)) }

/**
 * "Your month ahead" on the morning of the 1st (docs/YEARLY_2027.md "Push"): the month's
 * title from the sign's Western yearly plan (the stored sign is the tropical sun sign),
 * then " · Lean into: …" when the whole stays within `max`. Throws when the year has no
 * pages or the language's yearly texts are not ready (the normal morning line goes then).
 * { title, body, key, month: 'mNN', year }
 */
export function composeSignMonth(slug, locale, tz, nowMs, { max = SIGN_LINE_MAX } = {}) {
  if (!SIGN_SLUGS.includes(slug)) throw new Error('invalid sign')
  const l = MESSAGES[locale] ? locale : 'en'
  const t = yearly(l)
  if (!t) throw new Error('yearly texts not ready')
  const day = localDay(nowMs, tz || 'UTC')
  if (!YEARS.includes(day.y)) throw new Error('no yearly pages for this year')
  const month = day.m - 1
  const plan = planSign(signYear(day.y, 'western', slug)).months[month]
  const name = t.names.sign.western[slug].n
  const monthName = new Intl.DateTimeFormat(intlLocale(l), { month: 'long', timeZone: 'UTC' }).format(new Date(Date.UTC(day.y, month, 15)))
  const fill = (s, v) => String(s || '').replace(/\{(\w+)\}/g, (_, k) => v[k] ?? '')
  const title = fill(MESSAGES[l].reminders.month.title, { sign: name, month: monthName })
  const head = t.month.title[plan.title[0]][plan.title[1]]
  const lean = t.month.lean[plan.lean[0]][plan.lean[1]]
  if (!head || !name) throw new Error('yearly text missing')
  const long = `${head} · ${t.ui.leanInto}: ${lean}`
  const body = lean && [...long].length <= max ? long : head
  return { title, body, key: day.key, month: `m${String(month + 1).padStart(2, '0')}`, year: day.y }
}

/**
 * Same, but never throws: a sign bug must never block a morning. Returns null (the
 * generic text is sent) and logs once per call. `memo` (Map) caches per send run.
 */
export function signMorning(slug, locale, tz, nowMs, memo = null, { monthAhead = false } = {}) {
  const key = `${slug}|${locale}|${localDay(nowMs, tz || 'UTC').key}|${monthAhead ? 'm' : 'd'}`
  if (memo?.has(key)) return memo.get(key)
  let out = null
  // The 1st: the month ahead, when the yearly texts of this language are ready; else the day's line.
  if (monthAhead) { try { out = composeSignMonth(slug, locale, tz, nowMs) } catch { out = null } }
  if (!out) try { out = composeSignMorning(slug, locale, tz, nowMs) } catch (e) { console.error('push sign text failed', slug, e?.message) }
  memo?.set(key, out)
  return out
}
