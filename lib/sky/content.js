// Words and filled-in facts for one sky explainer in one language (server only).
import { intlLocale, timeOptions } from '@/i18n/routing'
import { SIGNS } from '@/lib/cosmic/data'
import { getSignBySlug } from '@/lib/zodiacData'
import { EXPLAINERS, istDate } from './explainers'
import en from '@/content/sky/en'
import hi from '@/content/sky/hi'
import bn from '@/content/sky/bn'

const CONTENT = { en, hi, bn }
export const skyContent = (locale) => CONTENT[locale] || en

/** Replaces {name} with vars[name] in a string, or in every string of an array or object. */
export function fill(x, vars) {
  if (typeof x === 'string') return x.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? vars[k] : m))
  if (Array.isArray(x)) return x.map((y) => fill(y, vars))
  if (x && typeof x === 'object') return Object.fromEntries(Object.entries(x).map(([k, v]) => [k, fill(v, vars)]))
  return x
}

/**
 * A clock time for the explainer text. Bengali names the part of the day before the time, as
 * people write it ("রাত ১১:০৫"), so a case ending in the text ("{retroTime}-এ") joins the
 * digits: "রাত ১১:০৫-এ", never "১১:০৫ রাত্রি-এ". Other languages as Intl writes them.
 */
export function clockTime(fmt, date, locale) {
  if (locale !== 'bn') return fmt.format(date)
  const parts = fmt.formatToParts(date)
  const period = parts.find((p) => p.type === 'dayPeriod')?.value
  const clock = parts.filter((p) => p.type !== 'dayPeriod').map((p) => p.value).join('').trim()
  return period ? `${BN_PERIOD[period] || period} ${clock}` : clock
}
const BN_PERIOD = { 'রাত্রি': 'রাত' }

/**
 * The placeholder values for an explainer. `names` gives the words that come from the
 * site's messages: { nakshatra: (i) => name, mantra: (planet) => text }.
 */
export function skyVars(slug, locale, names) {
  const f = EXPLAINERS[slug].facts
  const L = intlLocale(locale)
  const dateFmt = new Intl.DateTimeFormat(L, { day: 'numeric', month: 'long', timeZone: 'UTC' })
  const timeFmt = new Intl.DateTimeFormat(L, { ...timeOptions(locale), timeZone: 'Asia/Kolkata' })
  const num = new Intl.NumberFormat(L, { useGrouping: false, maximumFractionDigits: 2 })
  const date = (key) => dateFmt.format(new Date(`${key.slice(0, 10)}T12:00:00Z`))
  const time = (s) => clockTime(timeFmt, istDate(s), locale)
  const sign = (i) => getSignBySlug(SIGNS[i], locale)?.name || SIGNS[i]
  if (EXPLAINERS[slug].kind === 'sankranti') {
    return {
      ingressDate: date(f.ingress), ingressTime: time(f.ingress), festivalDate: date(f.festival),
      tropSign: sign(f.tropical.sign), tropDeg: num.format(f.tropical.deg), solsticeDate: date(f.solstice),
      prevIngressDate: date(f.prev.ingress), prevIngressTime: time(f.prev.ingress), prevFestivalDate: date(f.prev.festival),
      nextIngressDate: date(f.next.ingress), nextIngressTime: time(f.next.ingress), nextFestivalDate: date(f.next.festival),
    }
  }
  if (EXPLAINERS[slug].kind === 'mercury') {
    return {
      retroDate: date(f.retro), retroTime: time(f.retro), directDate: date(f.direct), directTime: time(f.direct),
      windowFrom: date(f.window.from), windowTo: date(f.window.to), shadowFrom: date(f.shadowFrom), shadowTo: date(f.shadowTo),
      retroSign: sign(f.tropical.retroSign), directSign: sign(f.tropical.directSign),
      retroDeg: num.format(f.tropical.retroDeg), directDeg: num.format(f.tropical.directDeg), backInto: date(f.tropical.backInto),
      sRetroSign: sign(f.sidereal.retroSign), sDirectSign: sign(f.sidereal.directSign), sBackInto: date(f.sidereal.backInto),
      mercuryMantra: names.mantra('Mercury'),
    }
  }
  return {
    peakDate: date(f.peak), p1Time: time(f.p1), peakTime: time(f.peak), p4Time: time(f.p4),
    hours: num.format(Math.floor(f.durationMin / 60)), minutes: num.format(f.durationMin % 60), mag: num.format(f.penMag),
    moonSign: sign(f.moonTropical), sMoonSign: sign(f.moonSidereal), nakshatra: names.nakshatra(f.nakshatra),
    solarDate: date(f.solar.date),
  }
}

/** The sign (0 = Aries) whose house each sign's line is counted to. */
export const houseSign = (slug) => {
  const e = EXPLAINERS[slug]
  if (e.kind === 'sankranti') return e.facts.tropical.sign
  return e.kind === 'mercury' ? e.facts.tropical.retroSign : e.facts.moonTropical
}

/** Title and one-line summary of an explainer, for links from other pages. */
export function skyTeaser(slug, locale) {
  const c = skyContent(locale).articles[slug]
  const vars = skyVars(slug, locale, { mantra: () => '', nakshatra: () => '' })
  return { slug, icon: EXPLAINERS[slug].icon, title: c.title, short: fill(c.short, vars) }
}
