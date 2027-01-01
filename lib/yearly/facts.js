// SERVER / BUILD ONLY (imports astronomy-engine through lib/astro). Never import this
// from a client component: pages are static (SSG) and pass small JSON down as props.
// tests/unit/kit.test.mjs greps the client chunks for astronomy-engine.
//
// The yearly forecast's data layer (docs/YEARLY_2027.md "Data layer"): the real sky of a
// calendar year, computed with astronomy-engine, in one of two zodiacs, then mapped to one
// sign's whole-sign houses. Language-neutral: keys, indexes and date keys only; words live
// in content/yearly/<locale>.js and are put together by lib/yearly/compose.js.
//
//   skyYear(year, system)        the sign-independent sky: every body's sign segments,
//                                ingresses and stations (to the minute, India time),
//                                retrograde windows, eclipses and the Sun's month signs.
//   signYear(year, system, slug) that sky in one sign's houses, month by month, with a
//                                relative "energy" (1-5) per month, best / pace months and
//                                the year's key dates. Deterministic and memoised.
//
// Systems: 'western' = tropical zodiac, houses from the sun sign (as /signs/<slug> and the
// kit); 'vedic' = sidereal zodiac (Lahiri ayanamsa, lib/astro) with Rahu and Ketu (mean
// nodes), houses from the rashi (gochar is classically read from the Moon sign; a visitor
// who only knows their date of birth uses their sidereal sun sign, the pages say so).
// lib/astro's true Lahiri ayanamsa matches the Swiss Ephemeris to seconds, but panchangs
// differ among themselves by a few minutes; at month granularity that only matters for an
// ingress within minutes of midnight, which skyYear flags with `nearMidnight`
// (tools/yearly-facts.mjs prints them).
//
// Dates are India time (the site day): 'YYYY-MM-DD' keys; instants 'YYYY-MM-DDTHH:MM'.
import { tropical, sidereal, speed, eclipses as findEclipses } from '@/lib/astro'
import { GOOD_HOUSES } from '@/lib/cosmic/data'
import { houseOf } from '@/lib/kit/compose'
import { SIGN_SLUGS } from '@/lib/signSlugs'
import { EXPLAINERS } from '@/lib/sky/explainers'

export const SYSTEMS = ['western', 'vedic']
// The app's birth-date finder names the two zodiacs 'tropical' and 'sidereal'.
export const SYSTEM_OF = { tropical: 'western', sidereal: 'vedic' }
export const ZODIAC_OF = { western: 'tropical', vedic: 'sidereal' }
export const BODIES = {
  western: ['Sun', 'Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn'],
  vedic: ['Sun', 'Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn', 'Rahu', 'Ketu'],
}
// Bodies that can station (the mean nodes always move backwards and never station).
export const STATIONING = ['Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn']
// How much each body's house counts towards a month's energy (docs/YEARLY_2027.md "Energy").
export const WEIGHT = { Sun: 1, Mercury: 0.6, Venus: 0.8, Mars: 1, Jupiter: 1.6, Saturn: 1.4, Rahu: 0.8, Ketu: 0.5 }

const MIN = 60000
const HOUR = 60 * MIN
const DAY = 86400000
const IST = 330 * MIN
const norm = (x) => ((x % 360) + 360) % 360
const signAt = (system, body, date) => Math.floor(norm((system === 'vedic' ? sidereal : tropical)(body, date)) / 30)
// 12:00 India time on a calendar day; an instant as India time text / date key.
const noonIst = (y, m, d) => Date.UTC(y, m - 1, d, 6, 30)
export const istText = (ms) => new Date(Math.round(ms / MIN) * MIN + IST).toISOString().slice(0, 16)
const istKey = (ms) => istText(ms).slice(0, 10)
const minutesIntoDay = (ms) => { const t = istText(ms); return Number(t.slice(11, 13)) * 60 + Number(t.slice(14, 16)) }
const good = (body, house) => GOOD_HOUSES[body].includes(house)

// First instant in (a, b] where test(ms) differs from test(a), to the second (test changes once in the span).
function bisect(test, a, b) {
  const was = test(a)
  while (b - a > 1000) { const m = (a + b) / 2; if (test(m) === was) a = m; else b = m }
  return b
}

/** Minutes-of-day within the window of midnight a body needs to move 0.01 deg (30 at least). */
function nearMidnight(mins, body, at) {
  const v = Math.abs(speed(body, new Date(at))) || 1e-6 // degrees a day
  const win = Math.min(720, Math.max(30, (0.01 / v) * 1440))
  return mins < win || mins > 1440 - win
}

const skies = new Map()

/** The sign-independent sky of `year` in `system` ('western' | 'vedic'). */
export function skyYear(year, system) {
  year = Number(year)
  if (!SYSTEMS.includes(system)) throw new Error(`unknown system ${system}`)
  const memo = `${year}|${system}`
  if (skies.has(memo)) return skies.get(memo)
  const bodies = BODIES[system]
  // Scan a little past both ends so windows that straddle New Year get their real ends.
  const pad = 200
  const t0 = noonIst(year, 1, 1) - pad * DAY
  const n = Math.round((noonIst(year, 12, 31) - noonIst(year, 1, 1)) / DAY) + 1 + 2 * pad
  const rows = []
  for (let i = 0; i < n; i++) {
    const t = t0 + i * DAY
    const date = new Date(t)
    const row = { t, key: istKey(t), sign: {}, retro: {} }
    for (const b of bodies) row.sign[b] = signAt(system, b, date)
    for (const b of STATIONING) row.retro[b] = speed(b, date) < 0
    rows.push(row)
  }
  const inYear = (k) => k.startsWith(`${year}-`)

  // Ingresses, to the minute (bisection between the two noons), kept when the instant is in the year.
  const ingresses = []
  for (let i = 1; i < rows.length; i++) {
    for (const b of bodies) {
      const from = rows[i - 1].sign[b], to = rows[i].sign[b]
      if (from === to) continue
      const at = bisect((ms) => signAt(system, b, new Date(ms)) === from, rows[i - 1].t, rows[i].t)
      if (!inYear(istKey(at))) continue
      const mins = minutesIntoDay(at)
      ingresses.push({
        body: b, from, to, at: istText(at), date: istKey(at),
        // Backwards into the previous sign (retrograde), as Mercury out of Pisces in February.
        retro: b === 'Rahu' || b === 'Ketu' ? false : (to - from + 12) % 12 === 11,
        // Near midnight: a panchang's ayanamsa or ephemeris (~0.01 deg apart at most) could
        // give the other date. The window is the time the body takes to move 0.01 deg (30 minutes at least),
        // so a slow body near a station (retrograde Mars, 10 Mar 2027) is flagged too.
        ...(system === 'vedic' && nearMidnight(mins, b, at) ? { nearMidnight: true } : {}),
      })
    }
  }

  // Stations and retrograde windows (first and last retrograde noon; the station instant to the minute).
  const stations = []
  const retro = []
  for (const b of STATIONING) {
    let open = null
    for (let i = 1; i < rows.length; i++) {
      const was = rows[i - 1].retro[b], is = rows[i].retro[b]
      if (was === is) continue
      const at = bisect((ms) => speed(b, new Date(ms)) < 0, rows[i - 1].t, rows[i].t)
      const st = { body: b, type: is ? 'retro' : 'direct', at: istText(at), date: istKey(at), sign: signAt(system, b, new Date(at)) }
      if (is) open = { body: b, from: st.date, fromAt: st.at, sign: st.sign }
      else if (open) {
        const w = { ...open, to: st.date, toAt: st.at, endSign: st.sign }
        if (w.to >= `${year}-01-01` && w.from <= `${year}-12-31`) retro.push(w)
        open = null
      }
      if (inYear(st.date)) stations.push(st)
    }
  }
  stations.sort((a, c) => (a.at < c.at ? -1 : 1))
  retro.sort((a, c) => (a.fromAt < c.fromAt ? -1 : 1))

  // Sign segments per body inside the year (by noon rows), for "where is Jupiter all year".
  const segments = {}
  for (const b of bodies) {
    const out = []
    for (const r of rows) {
      if (!inYear(r.key)) continue
      const last = out[out.length - 1]
      if (last && last.sign === r.sign[b]) last.to = r.key
      else out.push({ sign: r.sign[b], from: r.key, to: r.key })
    }
    segments[b] = out
  }

  // Eclipses: the Sun's sign for a solar eclipse, the Moon's for a lunar one, in this zodiac.
  const eclipses = findEclipses(new Date(noonIst(year, 1, 1) - 2 * DAY), 370)
    .filter((e) => inYear(istKey(e.date.getTime())))
    .map((e) => ({
      type: e.type, kind: e.kind, at: istText(e.date.getTime()), date: istKey(e.date.getTime()),
      sign: signAt(system, e.type === 'solar' ? 'Sun' : 'Moon', e.date),
    }))

  // The Sun per calendar month. Western: the sign it is in on the 1st (it moves on around
  // the 20th, so that sign holds most of the month). Vedic: the sign it enters during the
  // month (the Sankranti, around the 14th), which names the solar month in the panchang.
  // Either rule gives twelve different signs, so a sign's twelve months get twelve
  // different Sun houses (and titles). `ingress` is the move inside the month.
  const sun = Array.from({ length: 12 }, (_, m) => {
    const mk = `${year}-${String(m + 1).padStart(2, '0')}`
    const days = rows.filter((r) => r.key.startsWith(`${mk}-`))
    const ing = ingresses.find((e) => e.body === 'Sun' && e.date.startsWith(`${mk}-`)) || null
    const main = system === 'vedic' && ing ? ing.to : days[0].sign.Sun
    return { month: m, main, first: days[0].sign.Sun, ingress: ing && { to: ing.to, date: ing.date, at: ing.at } }
  })

  const facts = {
    year, system, bodies, ingresses, stations, retro, eclipses, sun, segments,
    // Kept for signYear only (not for pages).
    _days: rows.filter((r) => inYear(r.key)).map((r) => ({ key: r.key, sign: r.sign, retro: r.retro })),
  }
  skies.set(memo, facts)
  return facts
}

/**
 * The sky explainer (/sky/<slug>, lib/sky/explainers.js) about an event, or null. Matches a
 * Mercury retrograde station, a lunar eclipse and the Vedic Sun's entry into Makara
 * (Makar Sankranti) by date, a day either way (explainers publish Swiss Ephemeris times).
 */
export function explainerFor(ev, system) {
  const near = (a, b) => a && b && Math.abs(Date.parse(a.slice(0, 10)) - Date.parse(b.slice(0, 10))) <= DAY
  for (const [slug, x] of Object.entries(EXPLAINERS)) {
    const f = x.facts
    if (x.kind === 'mercury' && ev.kind === 'station' && ev.body === 'Mercury' && (near(ev.date, f.retro) || near(ev.date, f.direct))) return slug
    if (x.kind === 'lunar' && ev.kind === 'eclipse' && ev.type === 'lunar' && near(ev.date, f.peak)) return slug
    if (x.kind === 'lunar' && ev.kind === 'eclipse' && ev.type === 'solar' && f.solar && near(ev.date, f.solar.date)) return slug
    if (x.kind === 'sankranti' && system === 'vedic' && ev.kind === 'ingress' && ev.body === 'Sun' && ev.to === 9 && near(ev.date, f.ingress)) return slug
  }
  return null
}

const signs = new Map()

/**
 * One sign's year: `slug` is one of the twelve (lib/signSlugs.js). Houses are whole-sign,
 * counted from that sign (1 = the sign itself). See docs/YEARLY_2027.md for every field.
 */
export function signYear(year, system, slug) {
  const memo = `${year}|${system}|${slug}`
  if (signs.has(memo)) return signs.get(memo)
  const from = SIGN_SLUGS.indexOf(slug)
  if (from < 0) throw new Error(`unknown sign ${slug}`)
  const sky = skyYear(year, system)
  const H = (sign) => houseOf(sign, from)
  const bodies = sky.bodies

  const months = Array.from({ length: 12 }, (_, m) => {
    const mk = `${sky.year}-${String(m + 1).padStart(2, '0')}`
    const inMonth = (k) => k.startsWith(`${mk}-`)
    const days = sky._days.filter((r) => inMonth(r.key))
    const first = `${mk}-01`, last = days[days.length - 1].key
    // Days per house for every body, and its house on the 1st and on the last day.
    const stay = {}
    for (const b of bodies) {
      const count = {}
      for (const r of days) { const h = H(r.sign[b]); count[h] = (count[h] || 0) + 1 }
      const houses = Object.keys(count).map(Number)
      const main = houses.sort((a, c) => count[c] - count[a])[0]
      stay[b] = { main, start: H(days[0].sign[b]), end: H(days[days.length - 1].sign[b]), days: count }
    }
    const ingresses = sky.ingresses.filter((e) => inMonth(e.date)).map((e) => ({ body: e.body, house: H(e.to), date: e.date, at: e.at, retro: e.retro, sign: e.to }))
    const stations = sky.stations.filter((s) => inMonth(s.date)).map((s) => ({ body: s.body, type: s.type, house: H(s.sign), date: s.date, at: s.at, sign: s.sign }))
    const retro = sky.retro.filter((w) => w.to >= first && w.from <= last).map((w) => ({ body: w.body, from: w.from, to: w.to, house: H(w.sign), endHouse: H(w.endSign) }))
    const eclipses = sky.eclipses.filter((e) => inMonth(e.date)).map((e) => ({ type: e.type, kind: e.kind, date: e.date, at: e.at, house: H(e.sign), sign: e.sign }))
    const s = sky.sun[m]
    const sun = { house: H(s.main), firstHouse: H(s.first), ingress: s.ingress && { house: H(s.ingress.to), date: s.ingress.date } }

    // Energy score (docs/YEARLY_2027.md "Energy"): each body's share of the month in a
    // supportive house (GOOD_HOUSES) counts for, elsewhere against, by its weight; then
    // retrograde days, Mars stations and eclipses in the 1st, 7th or 8th take a little off.
    let score = 0
    for (const b of bodies) for (const [h, n] of Object.entries(stay[b].days)) score += WEIGHT[b] * (n / days.length) * (good(b, Number(h)) ? 1 : -1)
    const retroDays = (b) => days.filter((r) => r.retro[b]).length / days.length
    score -= 0.5 * retroDays('Mercury') + 0.6 * retroDays('Venus') + 0.8 * retroDays('Mars')
    if (stations.some((x) => x.body === 'Mars')) score -= 0.5
    for (const e of eclipses) score -= [1, 7, 8].includes(e.house) ? 1 : 0.4
    return { month: m, key: mk, sun, stay, ingresses, stations, retro, eclipses, score: Math.round(score * 1000) / 1000 }
  })

  // Relative energy 1-5 within this sign's own year (so every strip has a shape): the two
  // lowest months 1, the next two 2, the middle four 3, then two 4s and two 5s.
  const order = months.map((x) => x.month).sort((a, c) => months[a].score - months[c].score || a - c)
  const BAND = [1, 1, 2, 2, 3, 3, 3, 3, 4, 4, 5, 5]
  order.forEach((m, rank) => {
    const e = BAND[rank]
    months[m].energy = e
    months[m].tone = e >= 4 ? 'ease' : e <= 2 ? 'focus' : 'steady'
  })
  const best = order.slice(-3).reverse()
  const pace = order.slice(0, 2)

  // The year at a glance: Jupiter's and Saturn's houses (and the nodes' axis in Vedic), in order.
  const segs = (b) => sky.segments[b].map((x) => ({ house: H(x.sign), sign: x.sign, from: x.from, to: x.to }))
  const glance = { Jupiter: segs('Jupiter'), Saturn: segs('Saturn'), ...(system === 'vedic' ? { Rahu: segs('Rahu'), Ketu: segs('Ketu') } : {}) }
  // The house a slow body spends most of the year in.
  const mainHouse = (b) => glance[b].reduce((a, x) => { a[x.house] = (a[x.house] || 0) + (Date.parse(x.to) - Date.parse(x.from)) / DAY + 1; return a }, {})
  const longest = (b) => Number(Object.entries(mainHouse(b)).sort((a, c) => c[1] - a[1])[0][0])
  const yearHouses = { Jupiter: longest('Jupiter'), Saturn: longest('Saturn'), ...(system === 'vedic' ? { Rahu: longest('Rahu') } : {}) }

  // Key dates: Jupiter, Saturn and Rahu ingresses, every station, eclipses and (Vedic) the Sun entering Makara.
  const keyDates = []
  for (const e of sky.ingresses) {
    // Mars, Venus and Mercury sign changes are told in their month's section, not here;
    // Ketu moves with Rahu (always opposite), so the pair is one date.
    if (!['Jupiter', 'Saturn', 'Rahu'].includes(e.body) && !(system === 'vedic' && e.body === 'Sun' && e.to === 9)) continue
    const ev = { kind: 'ingress', body: e.body, date: e.date, at: e.at, to: e.to, house: H(e.to), retro: e.retro }
    keyDates.push({ ...ev, sky: explainerFor(ev, system) })
  }
  for (const s of sky.stations) {
    const ev = { kind: 'station', body: s.body, type: s.type, date: s.date, at: s.at, sign: s.sign, house: H(s.sign) }
    keyDates.push({ ...ev, sky: explainerFor(ev, system) })
  }
  for (const e of sky.eclipses) {
    const ev = { kind: 'eclipse', type: e.type, eclipseKind: e.kind, date: e.date, at: e.at, sign: e.sign, house: H(e.sign) }
    keyDates.push({ ...ev, sky: explainerFor(ev, system) })
  }
  keyDates.sort((a, c) => (a.at < c.at ? -1 : 1))

  const out = { year: sky.year, system, slug, index: from, months, best, pace, energy: months.map((x) => x.energy), glance, yearHouses, keyDates }
  signs.set(memo, out)
  return out
}

/** All 24 sign-years of a year (both systems), e.g. for generateStaticParams and the tools script. */
export function allSignYears(year) {
  return SYSTEMS.flatMap((system) => SIGN_SLUGS.map((slug) => signYear(year, system, slug)))
}
