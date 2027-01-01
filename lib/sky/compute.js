// SERVER / TOOLS ONLY (astronomy-engine). Computes the facts the sky explainers
// publish (lib/sky/explainers.js), so a script (tools/sky-facts.mjs) can print them
// and a unit test can check that every published date and time still matches.
// All instants are returned as Date objects; ist() turns one into India time text.
import * as A from 'astronomy-engine'
import { tropical, sidereal, speed, place } from '@/lib/astro'
import { CITIES } from '@/lib/astro/places'

const MIN = 60000
const DAY = 86400000
const sign = (lon) => Math.floor((((lon % 360) + 360) % 360) / 30)

/** 'YYYY-MM-DDTHH:MM' in India time (IST, UTC+5:30, no daylight saving), rounded to the minute. */
export function ist(date) {
  const t = Math.round(date.getTime() / MIN) * MIN + 330 * MIN
  return new Date(t).toISOString().slice(0, 16)
}

// The instant between a and b where the planet's daily motion changes sign, to the second.
function station(body, a, b) {
  const sa = Math.sign(speed(body, new Date(a)))
  while (b - a > 1000) {
    const m = (a + b) / 2
    if (Math.sign(speed(body, new Date(m))) === sa) a = m
    else b = m
  }
  return new Date((a + b) / 2)
}

// First instant after `from` (within `days`) where `test(date)` turns true (hourly steps, then bisection).
function firstWhen(test, from, days) {
  let t = from.getTime()
  const end = t + days * DAY
  const was = test(new Date(t))
  for (t += 3600000; t <= end; t += 3600000) {
    if (test(new Date(t)) !== was) {
      let a = t - 3600000, b = t
      while (b - a > 1000) { const m = (a + b) / 2; if (test(new Date(m)) !== was) b = m; else a = m }
      return new Date(b)
    }
  }
  return null
}

/** Mercury's retrograde loop that starts after `from`: both stations, signs and sign changes (tropical and Lahiri sidereal). */
export function mercuryRetro(from) {
  let t = from.getTime()
  let prev = speed('Mercury', new Date(t))
  const found = []
  for (let i = 1; i < 200 && found.length < 2; i++) {
    const u = t + i * DAY
    const s = speed('Mercury', new Date(u))
    if (Math.sign(s) !== Math.sign(prev) && (found.length || s < 0)) found.push(station('Mercury', u - DAY, u))
    prev = s
  }
  const [retro, direct] = found
  const at = (d) => ({ tropical: tropical('Mercury', d), sidereal: sidereal('Mercury', d) })
  const r = at(retro), d = at(direct)
  // Sign changes while retrograde (Mercury backs out of the sign it stationed in).
  const ingress = (fn) => firstWhen((x) => sign(fn('Mercury', x)) !== sign(fn('Mercury', retro)), retro, (direct - retro) / DAY)
  // The "shadow": from when Mercury first reaches the degree where it will turn direct,
  // to when it is back at the degree where it turned retrograde (the same in either zodiac).
  const ahead = (lon) => (x) => ((tropical('Mercury', x) - lon + 540) % 360) - 180 >= 0
  const shadowFrom = firstWhen(ahead(tropical('Mercury', direct)), new Date(retro.getTime() - 60 * DAY), 60)
  const shadowTo = firstWhen(ahead(tropical('Mercury', retro)), direct, 60)
  return {
    retro, direct, shadowFrom, shadowTo,
    tropical: { retroSign: sign(r.tropical), retroDeg: r.tropical % 30, directSign: sign(d.tropical), directDeg: d.tropical % 30, backInto: ingress(tropical) },
    sidereal: { retroSign: sign(r.sidereal), retroDeg: r.sidereal % 30, directSign: sign(d.sidereal), directDeg: d.sidereal % 30, backInto: ingress(sidereal) },
  }
}

const separation = (date) => {
  // Angle between the Moon and the centre of the Earth's shadow (the anti-Sun), seen from the Earth's centre.
  const moon = A.GeoMoon(date), sun = A.GeoVector('Sun', date, true)
  const dm = moon.Length(), ds = sun.Length()
  const c = -(moon.x * sun.x + moon.y * sun.y + moon.z * sun.z) / (dm * ds)
  return { deg: (Math.acos(Math.min(1, Math.max(-1, c))) * 180) / Math.PI, dm }
}
const moonRadius = (dm) => (Math.asin(1737.4 / (dm * A.KM_PER_AU)) * 180) / Math.PI

/** The first lunar eclipse after `from`: kind, contacts, magnitudes, Moon's sign and how it looks from Indian cities. */
export function lunarEclipse(from) {
  const e = A.SearchLunarEclipse(from)
  const peak = e.peak.date
  const p1 = new Date(peak.getTime() - e.sd_penum * MIN)
  const p4 = new Date(peak.getTime() + e.sd_penum * MIN)
  const u1 = e.sd_partial ? new Date(peak.getTime() - e.sd_partial * MIN) : null
  const u4 = e.sd_partial ? new Date(peak.getTime() + e.sd_partial * MIN) : null
  // Magnitudes in astronomy-engine's own shadow model: at the outer contacts the Moon's
  // edge just touches the penumbra, which gives the penumbra's radius at this distance.
  const atP1 = separation(p1)
  const penumbra = atP1.deg - moonRadius(atP1.dm)
  const mid = separation(peak)
  const rm = moonRadius(mid.dm)
  const penMag = (penumbra + rm - mid.deg) / (2 * rm)
  // The umbra is narrower than the penumbra by twice the Sun's apparent radius (as seen
  // from the Earth); the 1.02 factor is the customary allowance for the atmosphere.
  const sunR = (Math.asin(696000 / (A.GeoVector('Sun', peak, true).Length() * A.KM_PER_AU)) * 180) / Math.PI
  const umbra = penumbra - 2 * 1.02 * sunR
  const umbMag = (umbra + rm - mid.deg) / (2 * rm)
  const moonTropical = A.EclipticGeoMoon(peak).lon
  const moonSidereal = sidereal('Moon', peak)
  const india = CITIES.filter((c) => c.tz === 'Asia/Kolkata').map((c) => {
    const o = new A.Observer(c.lat, c.lon, 0)
    const alt = (d) => { const q = A.Equator('Moon', d, o, true, true); return A.Horizon(d, o, q.ra, q.dec, 'normal').altitude }
    const set = A.SearchRiseSet('Moon', o, -1, new Date(peak.getTime() - 6 * 3600000), 1)
    const rise = A.SearchRiseSet('Sun', o, +1, new Date(peak.getTime() - 6 * 3600000), 1)
    return { id: c.id, altP1: alt(p1), altPeak: alt(peak), altP4: alt(p4), moonset: set?.date || null, sunrise: rise?.date || null }
  })
  return {
    kind: e.kind, p1, peak, p4, u1, u4, penMag, umbMag,
    durationMin: Math.round(e.sd_penum * 2),
    moon: { tropicalSign: sign(moonTropical), siderealSign: sign(moonSidereal), nakshatra: place(moonSidereal).nakshatra },
    india,
  }
}

/** The first solar eclipse after `from` (global): kind and peak. */
export function solarEclipse(from) {
  const s = A.SearchGlobalSolarEclipse(from)
  return { kind: s.kind, peak: s.peak.date, lat: s.latitude, lon: s.longitude }
}

/**
 * Makar Sankranti of `year`: the instant the Sun enters sidereal (Lahiri) Makara, with the
 * same ayanamsa as the Panchang and the festival alerts (lib/astro), to the second; the
 * Sun's tropical sign and degree then; and the December solstice before it, when the Sun
 * enters tropical Capricorn and starts north.
 */
export function makarSankranti(year) {
  const from = new Date(Date.UTC(year, 0, 1))
  const ingress = firstWhen((x) => sign(sidereal('Sun', x)) === 9, from, 31)
  const lon = tropical('Sun', ingress)
  const solstice = firstWhen((x) => sign(tropical('Sun', x)) === 9, new Date(Date.UTC(year - 1, 11, 15)), 15)
  return { ingress, tropicalSign: sign(lon), tropicalDeg: lon % 30, solstice }
}
