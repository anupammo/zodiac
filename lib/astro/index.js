// Vedic astronomy on the device (and on the server for sky alerts).
// Positions come from astronomy-engine (truncated VSOP87 / ELP), with Jupiter and Saturn topped
// up from the full VSOP87 (./vsopOuter.js); this file turns them into sidereal (Lahiri)
// longitudes, Panchang, a birth chart, Vimshottari dasha and upcoming sky events. Pure functions only.
//
// Accuracy against the Swiss Ephemeris (DE431 files, default apparent positions), 1900–2100:
// Sun within 2.6″ to 2075 (6.4″ by 2100, ΔT), Mars 13″ (at close approach; 2″ rms), Jupiter and
// Saturn about 2″ at solar conjunction, under 1.6″ more than 10° from the Sun (both were 10–13″
// with astronomy-engine alone). Light time, aberration and the true ecliptic and equinox of date
// are treated as the Swiss Ephemeris treats them (to 0.01″); it also bends light near the Sun
// (up to about 2″ for a planet next to it), which is left out here. vsopOuter.js is the
// difference from astronomy-engine 2.1.19's own series, so the version is pinned.

import * as A from 'astronomy-engine'
import { partsIn, zonedToUtc } from '@/lib/push/schedule'
import { cityForTz } from './places'
import { meanAyanamsaT } from './ayanamsa'
import { VSOP_OUTER } from './vsopOuter'

const DAY = 86400000
const J2000 = Date.UTC(2000, 0, 1, 12)
const NAK = 360 / 27
export const norm = (x) => ((x % 360) + 360) % 360
const rad = (d) => (d * Math.PI) / 180
const deg = (r) => (r * 180) / Math.PI

export const PLANETS = ['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn', 'Rahu', 'Ketu']

// Lahiri (Chitrapaksha) ayanamsa as the Swiss Ephemeris computes it (SE_SIDM_LAHIRI), which
// Drik Panchang and the printed panchangs follow. The mean ayanamsa (./ayanamsa.js, shared with
// the client) is its value at J2000 plus the IAU 2006 general precession; the true ayanamsa
// adds the nutation in longitude (astronomy-engine's IAU 2000B, the one already in every
// tropical longitude here), so sidereal = tropical of date − true ayanamsa measures from the
// mean equinox, as the Swiss Ephemeris sidereal positions do.

/** Julian centuries (TT) since J2000 and the nutation in longitude (degrees) at an instant. */
function timeOf(date) {
  const t = A.MakeTime(date)
  return { T: t.tt / 36525, dpsi: A.e_tilt(t).dpsi / 3600 }
}

/** Mean Lahiri ayanamsa in degrees (no nutation). */
export const meanAyanamsa = (date) => meanAyanamsaT(timeOf(date).T)

/** True Lahiri ayanamsa in degrees (with nutation), as Swiss Ephemeris SE_SIDM_LAHIRI. */
export function ayanamsa(date) {
  const { T, dpsi } = timeOf(date)
  return meanAyanamsaT(T) + dpsi
}

/** Tropical (true equinox of date, as astronomy-engine gives) longitude of a body, degrees. */
export function tropical(body, date) {
  if (body === 'Sun') return A.SunPosition(date).elon
  if (body === 'Moon') return A.EclipticGeoMoon(date).lon
  if (body === 'Rahu' || body === 'Ketu') {
    // Mean node (mean equinox of date), moved to the true equinox as the other bodies are.
    const { T, dpsi } = timeOf(date)
    const node = norm(125.04452 - 1934.136261 * T + 0.0020708 * T * T + dpsi)
    return body === 'Rahu' ? node : norm(node + 180)
  }
  return A.Ecliptic(geoVector(body, date)).elon
}

// astronomy-engine's VSOP87 series for Jupiter and Saturn stop at ~1e-5 rad terms, which left
// Saturn up to 13″ (about 50 minutes on an ingress) off. Add the missing VSOP87B terms to the
// heliocentric longitude and radius; the light-time and aberration correction of GeoVector is
// kept (the extra terms move the planet by at most ~0.001 AU, too little to change either).
const seriesSum = (series, t) => {
  let sum = 0
  let tk = 1
  for (const terms of series) {
    let s = 0
    for (const [a, p, f] of terms) s += a * Math.cos(p * 1e-5 + f * 1e-4 * t)
    sum += s * tk
    tk *= t
  }
  return sum * 1e-9
}
function geoVector(body, date) {
  const g = A.GeoVector(body, date, true)
  const extra = VSOP_OUTER[body]
  if (!extra) return g
  const t = g.t.tt / 365250
  const h = A.HelioVector(body, g.t)
  // J2000 equator → VSOP87 ecliptic (the inverse of astronomy-engine's VsopRotate).
  const x = h.x - 0.000000479966 * h.y
  const y = 0.00000044036 * h.x + 0.917482137087 * h.y + 0.397776982902 * h.z
  const z = -0.000000190919 * h.x - 0.397776982902 * h.y + 0.917482137087 * h.z
  const r = Math.hypot(x, y, z)
  const q = (r + seriesSum(extra.R, t)) / r // radius scale; the latitude is kept
  const lon = Math.atan2(y, x) + seriesSum(extra.L, t)
  const ex = q * Math.hypot(x, y) * Math.cos(lon)
  const ey = q * Math.hypot(x, y) * Math.sin(lon)
  const ez = q * z
  const dx = ex + 0.00000044036 * ey - 0.000000190919 * ez - h.x
  const dy = -0.000000479966 * ex + 0.917482137087 * ey - 0.397776982902 * ez - h.y
  const dz = 0.397776982902 * ey + 0.917482137087 * ez - h.z
  return new A.Vector(g.x + dx, g.y + dy, g.z + dz, g.t)
}

export const sidereal = (body, date) => norm(tropical(body, date) - ayanamsa(date))

/** Daily motion in degrees (negative = retrograde). */
export function speed(body, date) {
  const a = tropical(body, new Date(date.getTime() - DAY / 2))
  const b = tropical(body, new Date(date.getTime() + DAY / 2))
  return ((b - a + 540) % 360) - 180
}

/** Sign (0 = Aries), degree inside the sign, nakshatra (0..26) and pada (1..4) of a sidereal longitude. */
export function place(lon) {
  const l = norm(lon)
  const nak = Math.floor(l / NAK)
  return { lon: l, sign: Math.floor(l / 30), deg: l % 30, nakshatra: nak, pada: Math.floor((l - nak * NAK) / (NAK / 4)) + 1 }
}

/** Tropical ascendant for an instant and place. */
export function ascendantTropical(date, lat, lon) {
  const T = (date.getTime() - J2000) / (36525 * DAY)
  const eps = rad(23.439291 - 0.0130042 * T)
  const ramc = rad(norm(A.SiderealTime(date) * 15 + lon))
  const asc = Math.atan2(Math.cos(ramc), -(Math.sin(ramc) * Math.cos(eps) + Math.tan(rad(lat)) * Math.sin(eps)))
  return norm(deg(asc))
}
export const ascendant = (date, lat, lon) => norm(ascendantTropical(date, lat, lon) - ayanamsa(date))

// ── Time helpers ────────────────────────────────────────────────────────────

/** Local calendar date {y, m, d} of an instant in an IANA zone. */
export function localDate(ms, tz) {
  const p = partsIn(ms, tz)
  return { y: p.y, m: p.m, d: p.d }
}
export const dateKey = ({ y, m, d }) => `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`
export function parseKey(key) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(key || '')
  return m ? { y: +m[1], m: +m[2], d: +m[3] } : null
}
export function addDays({ y, m, d }, n) {
  const t = new Date(Date.UTC(y, m - 1, d + n))
  return { y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate() }
}
const weekday = ({ y, m, d }) => new Date(Date.UTC(y, m - 1, d)).getUTCDay()

// Find when f(t) (an angle growing ~monotonically) reaches `target` between t0 and t1 (ms).
function crossing(f, target, t0, t1) {
  const diff = (t) => ((f(new Date(t)) - target + 540) % 360) - 180
  let a = t0
  let b = t1
  if (diff(a) >= 0 || diff(b) < 0) return null
  for (let i = 0; i < 40 && b - a > 20000; i++) {
    const mid = (a + b) / 2
    if (diff(mid) < 0) a = mid
    else b = mid
  }
  return new Date(b)
}

// ── Panchang ────────────────────────────────────────────────────────────────

const elong = (d) => norm(tropical('Moon', d) - tropical('Sun', d))
const yogaAngle = (d) => norm(sidereal('Sun', d) + sidereal('Moon', d))
const moonSid = (d) => sidereal('Moon', d)

// Karana index (0..10) for the half-tithi number 0..59.
// 0 Bava … 6 Vishti repeat; 7 Shakuni, 8 Chatushpada, 9 Naga, 10 Kimstughna.
export function karanaOf(half) {
  if (half === 0) return 10
  if (half >= 57) return half - 50
  return (half - 1) % 7
}

// Parts of the daytime (1-based, of 8) for Rahu kaal, Yamaganda and Gulika, Sunday first.
const RAHU = [8, 2, 7, 5, 6, 4, 3]
const YAMA = [5, 4, 3, 2, 1, 7, 6]
const GULIKA = [7, 6, 5, 4, 3, 2, 1]

function riseSet(body, observer, dir, fromMs, days = 1.2) {
  const r = A.SearchRiseSet(body, observer, dir, new Date(fromMs), days)
  return r ? r.date : null
}

/**
 * Panchang for a local date at a place.
 * place = { lat, lon, tz }; key = 'YYYY-MM-DD' (local date). Values are taken at sunrise.
 */
export function panchang(key, { lat, lon, tz }) {
  const day = parseKey(key)
  const observer = new A.Observer(lat, lon, 0)
  const midnight = zonedToUtc(day.y, day.m, day.d, 0, 0, tz)
  const sunrise = riseSet('Sun', observer, +1, midnight) || new Date(midnight + 6 * 3600000)
  const sunset = riseSet('Sun', observer, -1, sunrise.getTime()) || new Date(sunrise.getTime() + 12 * 3600000)
  const nextRise = riseSet('Sun', observer, +1, sunset.getTime()) || new Date(sunrise.getTime() + DAY)
  const moonrise = riseSet('Moon', observer, +1, midnight, 1)
  const moonset = riseSet('Moon', observer, -1, midnight, 1)
  const t = sunrise.getTime()

  const e = elong(sunrise)
  const tithi = Math.floor(e / 12) // 0..29
  const half = Math.floor(e / 6) // 0..59
  const nak = Math.floor(moonSid(sunrise) / NAK)
  const yoga = Math.floor(yogaAngle(sunrise) / NAK)
  const end = (f, step, idx) => crossing(f, norm((idx + 1) * step), t, t + 1.6 * DAY)

  const wd = weekday(day)
  const length = sunset.getTime() - t
  const part = (n) => ({ start: new Date(t + ((n - 1) * length) / 8), end: new Date(t + (n * length) / 8) })
  const noon = t + length / 2

  return {
    date: key,
    weekday: wd,
    sunrise,
    sunset,
    moonrise,
    moonset,
    tithi: { index: tithi, paksha: tithi < 15 ? 'shukla' : 'krishna', number: (tithi % 15) + 1, end: end(elong, 12, tithi) },
    nakshatra: { index: nak, pada: place(moonSid(sunrise)).pada, end: end(moonSid, NAK, nak) },
    yoga: { index: yoga, end: end(yogaAngle, NAK, yoga) },
    karana: { index: karanaOf(half), end: end(elong, 6, half) },
    moonSign: place(moonSid(sunrise)).sign,
    sunSign: place(sidereal('Sun', sunrise)).sign,
    rahuKaal: part(RAHU[wd]),
    yamaganda: part(YAMA[wd]),
    gulika: part(GULIKA[wd]),
    abhijit: wd === 3 ? null : { start: new Date(noon - 24 * 60000), end: new Date(noon + 24 * 60000) },
    dayLength: length,
    nightLength: nextRise.getTime() - sunset.getTime(),
    month: lunarMonth(sunrise),
    moon: moonInfo(sunrise),
  }
}

/** Amanta lunar month (0 = Chaitra … 11 = Phalguna) and whether it is an adhik (extra) month. */
export function lunarMonth(date) {
  const prevNew = A.SearchMoonPhase(0, new Date(date.getTime() - 31 * DAY), 31)
  let start = prevNew.date
  // SearchMoonPhase returns the first new moon after the start; step forward to the last one before `date`.
  for (let i = 0; i < 2; i++) {
    const n = A.SearchMoonPhase(0, new Date(start.getTime() + DAY), 31)
    if (n && n.date < date) start = n.date
  }
  const next = A.SearchMoonPhase(0, new Date(start.getTime() + DAY), 31).date
  const s1 = Math.floor(sidereal('Sun', start) / 30)
  const s2 = Math.floor(sidereal('Sun', next) / 30)
  return { index: (s1 + 1) % 12, adhik: s1 === s2, start, end: next }
}

/** Moon phase angle (0 new, 180 full), illuminated fraction and the next new / full moon. */
export function moonInfo(date) {
  const phase = A.MoonPhase(date)
  const full = A.SearchMoonPhase(180, date, 31)
  const nu = A.SearchMoonPhase(0, date, 31)
  return {
    phase,
    illumination: (1 - Math.cos(rad(phase))) / 2,
    waxing: phase < 180,
    nextFull: full ? full.date : null,
    nextNew: nu ? nu.date : null,
  }
}

// ── Birth chart ─────────────────────────────────────────────────────────────

export const DASHA = [['Ketu', 7], ['Venus', 20], ['Sun', 6], ['Moon', 10], ['Mars', 7], ['Rahu', 18], ['Jupiter', 16], ['Saturn', 19], ['Mercury', 17]]
const YEAR = 365.25 * DAY

/**
 * Birth chart. birth = { date: Date (UTC instant), lat, lon, timeKnown }.
 * Without a birth time the ascendant and houses are left out (the Moon can move ~7°).
 */
export function kundli({ date, lat, lon, timeKnown = true }) {
  const planets = PLANETS.map((name) => {
    const l = sidereal(name, date)
    const retro = name === 'Rahu' || name === 'Ketu' ? true : name === 'Sun' || name === 'Moon' ? false : speed(name, date) < 0
    return { name, ...place(l), retro }
  })
  const lagna = timeKnown && Number.isFinite(lat) && Number.isFinite(lon) ? place(ascendant(date, lat, lon)) : null
  for (const p of planets) p.house = lagna ? ((p.sign - lagna.sign + 12) % 12) + 1 : null
  const moon = planets.find((p) => p.name === 'Moon')
  return { date, lagna, planets, moonSign: moon.sign, nakshatra: moon.nakshatra, pada: moon.pada, dasha: vimshottari(date, moon.lon) }
}

/** Vimshottari mahadashas (with antardashas) from birth, covering 120 years. */
export function vimshottari(birth, moonLon) {
  const pos = norm(moonLon) / NAK
  const nak = Math.floor(pos)
  const first = nak % 9
  const elapsed = (pos - nak) * DASHA[first][1] * YEAR
  let start = birth.getTime() - elapsed
  const out = []
  for (let i = 0; i < 9; i++) {
    const [lord, years] = DASHA[(first + i) % 9]
    const len = years * YEAR
    const subs = []
    let s = start
    for (let j = 0; j < 9; j++) {
      const [sub, sy] = DASHA[(first + i + j) % 9]
      const sl = (years * sy * YEAR) / 120
      subs.push({ lord: sub, start: new Date(s), end: new Date(s + sl) })
      s += sl
    }
    out.push({ lord, start: new Date(start), end: new Date(start + len), subs })
    start += len
  }
  return out
}

/** The mahadasha and antardasha running at `when`. */
export function currentDasha(dasha, when = new Date()) {
  const maha = dasha.find((d) => d.start <= when && when < d.end)
  return maha ? { maha, sub: maha.subs.find((d) => d.start <= when && when < d.end) } : null
}

// ── Sky events ──────────────────────────────────────────────────────────────

export const RETRO_BODIES = ['Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn']

function refineStation(body, a, b) {
  const sp = (t) => speed(body, new Date(t))
  const sa = sp(a)
  for (let i = 0; i < 30 && b - a > 3600000; i++) {
    const mid = (a + b) / 2
    if (Math.sign(sp(mid)) === Math.sign(sa)) a = mid
    else b = mid
  }
  return new Date((a + b) / 2)
}

/**
 * Retrograde stations of the five visible planets from `from` for `days` days.
 * Returns [{ type: 'retro' | 'direct', body, date, sign }] sorted by date, and which planets are retrograde now.
 */
export function retrogrades(from = new Date(), days = 400) {
  const events = []
  const now = {}
  const t0 = from.getTime()
  for (const body of RETRO_BODIES) {
    let prev = speed(body, from)
    now[body] = prev < 0
    for (let i = 1; i <= days; i++) {
      const t = t0 + i * DAY
      const s = speed(body, new Date(t))
      if (Math.sign(s) !== Math.sign(prev)) {
        const date = refineStation(body, t - DAY, t)
        events.push({ type: s < 0 ? 'retro' : 'direct', body, date, sign: place(sidereal(body, date)).sign })
      }
      prev = s
    }
  }
  return { now, events: events.sort((a, b) => a.date - b.date) }
}

/**
 * Eclipses from `from` for about `days` days. With a place, solar eclipses carry
 * local visibility and lunar eclipses say whether the Moon is above the horizon at peak.
 */
export function eclipses(from = new Date(), days = 400, where = null) {
  const end = from.getTime() + days * DAY
  const out = []
  const observer = where ? new A.Observer(where.lat, where.lon, 0) : null
  let lunar = A.SearchLunarEclipse(from)
  while (lunar.peak.date.getTime() < end) {
    const peak = lunar.peak.date
    let visible = null
    if (observer) {
      const eq = A.Equator('Moon', peak, observer, true, true)
      visible = A.Horizon(peak, observer, eq.ra, eq.dec, 'normal').altitude > 0
    }
    out.push({ type: 'lunar', kind: lunar.kind, date: peak, durationMin: Math.round(lunar.sd_penum * 2), visible })
    lunar = A.NextLunarEclipse(lunar.peak)
  }
  let solar = A.SearchGlobalSolarEclipse(from)
  while (solar.peak.date.getTime() < end) {
    const peak = solar.peak.date
    let visible = null
    let localKind = null
    if (observer) {
      const local = A.SearchLocalSolarEclipse(new Date(peak.getTime() - DAY), observer)
      if (local && Math.abs(local.peak.time.date - peak) < 2 * DAY && local.peak.altitude > 0) {
        visible = true
        localKind = local.kind
      } else visible = false
    }
    out.push({ type: 'solar', kind: solar.kind, date: peak, visible, localKind })
    solar = A.NextGlobalSolarEclipse(solar.peak)
  }
  return out.sort((a, b) => a.date - b.date)
}

/** Sky events (stations and eclipses) in the next `days` days, soonest first. */
export function skyEvents(from = new Date(), days = 400, where = null) {
  return [...retrogrades(from, days).events, ...eclipses(from, days, where)].sort((a, b) => a.date - b.date)
}

/**
 * Sky events that fall on the local calendar day of `now` in `tz` (for the daily
 * "sky" push). `events` can be passed in so one cron run computes them once.
 */
export function skyEventsOn(now, tz, events = skyEvents(new Date(now - 1.5 * DAY), 4)) {
  const today = dateKey(localDate(now, tz))
  return events.filter((e) => dateKey(localDate(e.date.getTime(), tz)) === today)
}

// ── Festival days (for the "sky" push) ──────────────────────────────────────

// Tithi index (0..29) whose day is a festival alert: Shukla/Krishna Ekadashi, Purnima, Amavasya.
export const FESTIVAL_TITHIS = { 10: 'ekadashi', 25: 'ekadashi', 14: 'purnima', 29: 'amavasya' }
const tithiAt = (ms) => Math.floor(elong(new Date(ms)) / 12)
const sunSignAt = (ms) => Math.floor(sidereal('Sun', new Date(ms)) / 30)

// Sunrise on a local date at the city the Panchang page shows for this timezone (the page the
// sky push opens), so the push and the page agree on the day; 06:00 local when the zone has no
// default city or no sunrise. Cached: the sender asks once per zone per day.
const riseCache = new Map()
function dayStart(d, tz) {
  const key = `${tz}|${d.y}-${d.m}-${d.d}`
  if (riseCache.has(key)) return riseCache.get(key)
  const city = cityForTz(tz)
  let t = null
  if (city) {
    try { t = riseSet('Sun', new A.Observer(city.lat, city.lon, 0), +1, zonedToUtc(d.y, d.m, d.d, 0, 0, tz))?.getTime() ?? null } catch { t = null }
    // A sunrise that lands on another local date (polar edge cases) is no use.
    if (t != null && localDate(t, tz).d !== d.d) t = null
  }
  if (t == null) t = zonedToUtc(d.y, d.m, d.d, 6, 0, tz)
  if (riseCache.size > 2000) riseCache.clear()
  riseCache.set(key, t)
  return t
}

/**
 * Festival days on the local calendar day of `now` in `tz`:
 * Ekadashi, Purnima and Amavasya by the tithi at sunrise (at the timezone's default Panchang
 * city, else 06:00 local; a tithi that covers two sunrises counts on the first day; one that
 * begins and ends between them counts on the day it falls in), and Sankranti when the Sun
 * enters a sidereal sign: on that local day if it enters before 18:00 (roughly sunset),
 * otherwise on the next day, as Panchangs observe it.
 * Returns [{ type: 'ekadashi' | 'purnima' | 'amavasya', tithi, paksha, date } | { type: 'sankranti', sign, date }].
 */
export function festivalsOn(now, tz) {
  const day = localDate(now, tz)
  const at = (d, h) => zonedToUtc(d.y, d.m, d.d, h, 0, tz)
  const prev = addDays(day, -1)
  const next = addDays(day, 1)
  const today6 = at(day, 6)
  const t0 = tithiAt(dayStart(prev, tz))
  const t1 = tithiAt(dayStart(day, tz))
  const t2 = tithiAt(dayStart(next, tz))
  const out = []
  for (const [k, type] of Object.entries(FESTIVAL_TITHIS)) {
    const T = Number(k)
    const starts = t1 === T && t0 !== T
    const skipped = t1 === (T + 29) % 30 && t2 === (T + 1) % 30 // kshaya: begins and ends before tomorrow's sunrise
    if (starts || skipped) out.push({ type, tithi: T, paksha: T < 15 ? 'shukla' : 'krishna', date: new Date(today6) })
  }
  const s0 = sunSignAt(at(prev, 18))
  const s1 = sunSignAt(at(day, 18))
  if (s0 !== s1) out.push({ type: 'sankranti', sign: s1, date: new Date(today6) })
  return out
}

/** Everything the daily "sky" push can announce today: eclipses and stations first, then festival days. */
export function alertsOn(now, tz, events) {
  return [...skyEventsOn(now, tz, events), ...festivalsOn(now, tz)]
}
