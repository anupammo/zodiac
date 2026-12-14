// Cosmic engine: a person's astrological profile, remedies, numerology and
// transit-based daily / weekly / monthly guidance. Pure functions (no storage,
// no UI); every text is a message key so all three languages share one logic.
//
// Method (classical Vedic, as used in Indian almanacs):
// - Transits (gochar) are read from the Moon sign (Chandra rashi). A planet is
//   supportive in the houses listed in GOOD_HOUSES and challenging elsewhere.
// - The Moon in the 8th house from one's Moon sign is Chandrashtama, a day for caution.
// - Saturn in the 12th, 1st or 2nd house from the Moon sign is Sade Sati; in the 4th or 8th, Dhaiya.
// - Remedies (colour, gemstone, metal, day, direction, mantra) follow the ruling
//   planet: the Lagna lord when the birth time is known, else the Moon-sign lord
//   (Vedic), or the Sun-sign ruler (Western).
import { kundli, currentDasha, sidereal, place, speed, panchang, localDate, dateKey as akey, addDays as aAdd, parseKey, retrogrades, eclipses } from '@/lib/astro'
import { zonedToUtc } from '@/lib/push/schedule'
import { cityById, cityIdFor } from '@/lib/astro/places'
import { getZodiacSign } from '@/lib/zodiacLogic'

const DAY = 86400000
import { SIGNS, ELEMENT, elementOf, RULER, WEEKDAY_LORD, COLOR_HEX, REMEDY, WEEKDAY_COLORS, GOOD_HOUSES, reduceNum, lifePath, personalNumbers } from './data'
export * from './data'
const TRANSIT_BODIES = ['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn', 'Rahu', 'Ketu']

// ── Birth data ──────────────────────────────────────────────────────────────
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/

/** Birth instant and place. Without a birth time, noon is used and the Lagna is not computed. */
export function birthOf(member) {
  if (!member?.dob || !/^\d{4}-\d{2}-\d{2}$/.test(member.dob)) return null
  const [y, m, d] = member.dob.split('-').map(Number)
  const city = cityById(member.birthCity) || cityById(cityIdFor(member)) || cityById('delhi')
  const timeKnown = TIME_RE.test(member.birthTime || '')
  const [h, min] = timeKnown ? member.birthTime.split(':').map(Number) : [12, 0]
  return { date: new Date(zonedToUtc(y, m, d, h, min, city.tz)), city, timeKnown }
}

// ── Profile ─────────────────────────────────────────────────────────────────
/**
 * Everything static about a person: signs, nakshatra, Lagna, numbers, current
 * dasha and remedies. `now` only affects the running dasha.
 */
export function cosmicProfile(member, now = new Date()) {
  const b = birthOf(member)
  if (!b) return null
  const k = kundli({ date: b.date, lat: b.city.lat, lon: b.city.lon, timeKnown: b.timeKnown })
  const moon = k.planets.find((p) => p.name === 'Moon')
  // The Moon moves about 13° a day, so without a birth time the sign is certain
  // only when it sits away from a sign boundary.
  const moonSure = b.timeKnown || (moon.deg > 6.6 && moon.deg < 23.4)
  const sunTropical = getZodiacSign(member.dob, 'tropical')
  const sunSidereal = getZodiacSign(member.dob, 'sidereal')
  const vedic = member.system === 'sidereal'
  const sign = vedic ? sunSidereal : sunTropical
  let remedyFrom, remedySign
  if (vedic && k.lagna) { remedyFrom = 'lagna'; remedySign = k.lagna.sign }
  else if (vedic) { remedyFrom = 'moon'; remedySign = k.moonSign }
  else { remedyFrom = 'sun'; remedySign = SIGNS.indexOf(sunTropical) }
  const planet = RULER[remedySign]
  const dasha = currentDasha(k.dasha, now)
  return {
    sign, sunTropical, sunSidereal,
    moonSign: k.moonSign, moonSure, nakshatra: k.nakshatra, pada: k.pada,
    lagna: k.lagna?.sign ?? null, timeKnown: b.timeKnown, city: b.city.id,
    element: elementOf(SIGNS.indexOf(sign)),
    lifePath: lifePath(member.dob),
    dasha: dasha ? { maha: dasha.maha.lord, mahaEnd: dasha.maha.end, sub: dasha.sub?.lord, subEnd: dasha.sub?.end } : null,
    remedy: { from: remedyFrom, sign: remedySign, planet, ...REMEDY[planet] },
    planets: k.planets,
  }
}

// ── Transits ────────────────────────────────────────────────────────────────
export const houseFrom = (signIndex, fromSign) => ((signIndex - fromSign + 12) % 12) + 1

/** Where every planet is now, and its house and effect counted from `moonSign`. */
export function transits(moonSign, date = new Date()) {
  return TRANSIT_BODIES.map((name) => {
    const p = place(sidereal(name, date))
    const house = houseFrom(p.sign, moonSign)
    const retro = name === 'Rahu' || name === 'Ketu' ? true : name === 'Sun' || name === 'Moon' ? false : speed(name, date) < 0
    return { name, sign: p.sign, deg: p.deg, house, good: GOOD_HOUSES[name].includes(house), retro }
  })
}

/** Sade Sati (Saturn 12th/1st/2nd from the Moon) and Dhaiya (4th/8th). */
export function saturnStatus(moonSign, date = new Date()) {
  const house = houseFrom(place(sidereal('Saturn', date)).sign, moonSign)
  if (house === 12) return { kind: 'sadeSati', phase: 1, house }
  if (house === 1) return { kind: 'sadeSati', phase: 2, house }
  if (house === 2) return { kind: 'sadeSati', phase: 3, house }
  if (house === 4 || house === 8) return { kind: 'dhaiya', house }
  return { kind: 'none', house }
}

const clamp = (n, a, b) => Math.max(a, Math.min(b, n))
const noonAt = (key, tz) => { const { y, m, d } = parseKey(key); return new Date(zonedToUtc(y, m, d, 12, 0, tz)) }
const weekdayOf = (key) => { const { y, m, d } = parseKey(key); return new Date(Date.UTC(y, m - 1, d)).getUTCDay() }

// Tithis with a traditional observance (1–30, Shukla 1–15 then Krishna).
const TITHI_NOTES = { 4: 'chaturthi', 11: 'ekadashi', 13: 'pradosh', 15: 'purnima', 19: 'chaturthi', 26: 'ekadashi', 28: 'pradosh', 30: 'amavasya' }

/**
 * A day's guidance for one person at a place ({ lat, lon, tz }).
 * Returns keys and numbers only; the UI turns them into words.
 */
export function dayGuide(profile, member, key, where) {
  const date = noonAt(key, where.tz)
  const tr = transits(profile.moonSign, date)
  const moon = tr.find((t) => t.name === 'Moon')
  const chandrashtama = moon.house === 8
  const fast = tr.filter((t) => ['Sun', 'Mercury', 'Venus', 'Mars'].includes(t.name))
  const lean = fast.reduce((a, t) => a + (t.good ? 1 : -1), 0) / 4
  const score = clamp(Math.round(3 + (moon.good ? 1 : -1) + (chandrashtama ? -1 : 0) + lean), 1, 5)
  const dow = weekdayOf(key)
  const p = panchang(key, where)
  const tithiNum = p?.tithi?.index != null ? p.tithi.index + 1 : null
  const nums = personalNumbers(member.dob, key)
  // Lucky colour: the weekday's colour, unless the person's own planet colour shares the day.
  const colors = [...new Set([...WEEKDAY_COLORS[dow], ...profile.remedy.colors.filter((c) => WEEKDAY_COLORS[dow].includes(c))])]
  return {
    key, score, moonHouse: moon.house, moonSign: moon.sign, chandrashtama, dow,
    dayLord: WEEKDAY_LORD[dow], favorableDay: profile.remedy.day === dow,
    colors, luckyColor: colors[0], number: nums?.day ?? null, personal: nums,
    rahuKaal: p?.rahuKaal || null, abhijit: p?.abhijit || null, sunrise: p?.sunrise || null,
    tithi: tithiNum, tithiNote: tithiNum ? TITHI_NOTES[tithiNum] || null : null, nakshatra: p?.nakshatra?.index ?? null,
    transits: tr,
  }
}

/** The Monday–Sunday week around `key`: daily scores, best and caution days, ingresses and stations. */
export function weekGuide(profile, member, weekStartKey, where) {
  const start = parseKey(weekStartKey)
  const days = []
  for (let i = 0; i < 7; i++) {
    const key = akey(aAdd(start, i))
    const date = noonAt(key, where.tz)
    const moonHouse = houseFrom(place(sidereal('Moon', date)).sign, profile.moonSign)
    const good = GOOD_HOUSES.Moon.includes(moonHouse)
    days.push({ key, moonHouse, good, caution: moonHouse === 8 })
  }
  const from = noonAt(weekStartKey, where.tz)
  const to = new Date(from.getTime() + 7 * DAY)
  const focus = transits(profile.moonSign, new Date(from.getTime() + 3.5 * DAY)).filter((t) => ['Mercury', 'Venus', 'Mars'].includes(t.name))
  return { days, best: days.filter((d) => d.good && !d.caution).map((d) => d.key), caution: days.filter((d) => d.caution).map((d) => d.key), focus, ingresses: ingressesBetween(from, to), stations: retrogrades(from, 7).events }
}

/** The calendar month: slow-planet houses, Saturn status, ingresses, stations and eclipses. */
export function monthGuide(profile, member, monthKey, where) {
  const [y, m] = monthKey.split('-').map(Number)
  const from = new Date(zonedToUtc(y, m, 1, 0, 0, where.tz))
  const days = new Date(Date.UTC(y, m, 0)).getUTCDate()
  const mid = new Date(from.getTime() + (days / 2) * DAY)
  const tr = transits(profile.moonSign, mid)
  const pick = (n) => tr.find((t) => t.name === n)
  const nums = personalNumbers(member.dob, `${monthKey}-01`)
  return {
    month: monthKey, sun: pick('Sun'), jupiter: pick('Jupiter'), saturn: pick('Saturn'), rahu: pick('Rahu'), mars: pick('Mars'), venus: pick('Venus'),
    saturnStatus: saturnStatus(profile.moonSign, mid), personalMonth: nums?.month ?? null, personalYear: nums?.year ?? null,
    ingresses: ingressesBetween(from, new Date(from.getTime() + days * DAY)),
    stations: retrogrades(from, days).events,
    eclipses: eclipses(from, days, { lat: where.lat, lon: where.lon }),
  }
}

/** Planets changing sign between two instants (Sun to Saturn; daily steps, refined to the hour). */
export function ingressesBetween(from, to) {
  const out = []
  for (const name of ['Sun', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn', 'Rahu']) {
    let t = from.getTime()
    let s = place(sidereal(name, new Date(t))).sign
    for (t += DAY; t <= to.getTime(); t += DAY) {
      const s2 = place(sidereal(name, new Date(t))).sign
      if (s2 !== s) {
        let a = t - DAY, b = t
        for (let i = 0; i < 6; i++) { const c = (a + b) / 2; if (place(sidereal(name, new Date(c))).sign === s) a = c; else b = c }
        out.push({ name, from: s, to: s2, date: new Date(b) })
        s = s2
      }
    }
  }
  return out.sort((a, b) => a.date - b.date)
}

// ── Relationships ───────────────────────────────────────────────────────────
// Element harmony: same or complementary (fire–air, earth–water) flow easily.
const EL_SCORE = { 'fire-fire': 4, 'earth-earth': 4, 'air-air': 4, 'water-water': 4, 'air-fire': 5, 'earth-water': 5, 'earth-fire': 2, 'fire-water': 2, 'air-earth': 2, 'air-water': 3 }
export const elementPair = (a, b) => [a, b].sort().join('-')
export function harmony(signA, signB) {
  const ia = SIGNS.indexOf(signA), ib = SIGNS.indexOf(signB)
  if (ia < 0 || ib < 0) return null
  const pair = elementPair(elementOf(ia), elementOf(ib))
  const dist = Math.min((ib - ia + 12) % 12, (ia - ib + 12) % 12)
  // Trines (4) and sextiles (2) help; squares (3) and the 6-8 (5) add friction.
  const aspect = { 0: 0, 1: -0.5, 2: 0.5, 3: -1, 4: 1, 5: -1, 6: 0.5 }[dist]
  return { pair, aspect: dist, score: clamp(Math.round(EL_SCORE[pair] + aspect), 1, 5) }
}

// ── Mood insights ───────────────────────────────────────────────────────────
/** Average logged mood by lunar phase half (waxing / waning) and by Moon house. Needs 7+ logs. */
export function moodInsights(profile, logs, tz = 'Asia/Kolkata') {
  const rows = Object.entries(logs || {}).filter(([, d]) => typeof d?.mood === 'number').map(([key, d]) => {
    const date = noonAt(key, tz)
    const elong = ((sidereal('Moon', date) - sidereal('Sun', date)) % 360 + 360) % 360
    return { key, mood: d.mood, waxing: elong < 180, house: houseFrom(place(sidereal('Moon', date)).sign, profile.moonSign) }
  })
  if (rows.length < 7) return { count: rows.length, ready: false }
  const avg = (xs) => (xs.length ? xs.reduce((a, r) => a + r.mood, 0) / xs.length : null)
  const waxing = avg(rows.filter((r) => r.waxing)), waning = avg(rows.filter((r) => !r.waxing))
  const byHouse = {}
  for (const r of rows) (byHouse[r.house] ||= []).push(r)
  const houses = Object.entries(byHouse).filter(([, xs]) => xs.length >= 2).map(([h, xs]) => ({ house: Number(h), avg: avg(xs), n: xs.length })).sort((a, b) => b.avg - a.avg)
  return { count: rows.length, ready: true, overall: avg(rows), waxing, waning, best: houses[0] || null, worst: houses.length > 1 ? houses.at(-1) : null }
}

export { localDate, akey as astroDateKey }
