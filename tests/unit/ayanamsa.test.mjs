// lib/astro's Lahiri ayanamsa and sidereal positions against the Swiss Ephemeris
// (SE_SIDM_LAHIRI, true ayanamsa with nutation; pyswisseph 2.10.03, Moshier ephemeris).
// Reference instants are India time (IST, UTC+5:30), to the second, as the Swiss
// Ephemeris gives them. lib/astro must land within a minute of each (the two use slightly
// different ΔT and ephemerides: a few seconds). These are the times Drik Panchang prints.
import test from 'node:test'
import assert from 'node:assert/strict'
import { ayanamsa, meanAyanamsa, sidereal, ascendant, norm } from '@/lib/astro'
import { makarSankranti } from '@/lib/sky/compute.js'

const MIN = 60000
const NAK = 360 / 27
const istMs = (s) => new Date(`${s}+05:30`).getTime()
const diff = (a, b) => ((a - b + 540) % 360) - 180

// First instant after t0 (ms) where f (an angle growing ~monotonically) passes target, to ~1 s.
function crossing(f, target, t0, days) {
  const d = (t) => diff(f(new Date(t)), target)
  let a = t0
  let b = t0 + days * 86400000
  assert.ok(d(a) < 0 && d(b) >= 0, `no crossing of ${target}° in the window`)
  while (b - a > 1000) {
    const m = (a + b) / 2
    if (d(m) < 0) a = m
    else b = m
  }
  return b
}

// Search a window of ±`days` around the reference for the crossing and check it is within `tol` minutes.
function near(f, target, ref, label, tol = 1, days = 0.5) {
  const want = istMs(ref)
  const got = crossing(f, target, want - days * 86400000, 2 * days)
  const off = (got - want) / MIN
  assert.ok(Math.abs(off) <= tol, `${label}: ${new Date(got + 330 * MIN).toISOString().slice(0, 19)} IST, ${off.toFixed(2)} min from Swiss Ephemeris ${ref}`)
}

const sun = (d) => sidereal('Sun', d)
const moon = (d) => sidereal('Moon', d)
const elong = (d) => norm(sidereal('Moon', d) - sidereal('Sun', d))

test('Lahiri ayanamsa matches Swiss Ephemeris (true, with nutation) to 0.5″', () => {
  const cases = [
    [Date.UTC(1950, 0, 1), 23.157807576],
    [Date.UTC(2000, 0, 1), 23.853203493],
    [Date.UTC(2026, 0, 14), 24.222517336],
    [Date.UTC(2027, 0, 14), 24.237881269],
    [Date.UTC(2028, 0, 15), 24.253078891],
    [Date.UTC(2050, 5, 1), 24.564850113],
  ]
  for (const [t, want] of cases) {
    const got = ayanamsa(new Date(t))
    assert.ok(Math.abs(got - want) * 3600 < 0.5, `${new Date(t).toISOString()}: ${got} vs ${want} (${((got - want) * 3600).toFixed(2)}″)`)
  }
  // The mean ayanamsa (no nutation) at J2000, SE_SIDM_LAHIRI with SEFLG_NONUT: 23.8570732 on 2000-01-01 0h UT.
  assert.ok(Math.abs(meanAyanamsa(new Date(Date.UTC(2000, 0, 1))) - 23.8570732) * 3600 < 0.1)
})

test('Makar Sankranti 2026, 2027 and 2028 fall within a minute of the Swiss Ephemeris moments', () => {
  const ref = { 2026: '2026-01-14T15:07:19', 2027: '2027-01-14T21:10:25', 2028: '2028-01-15T03:24:01' }
  for (const [y, s] of Object.entries(ref)) {
    const off = (makarSankranti(Number(y)).ingress.getTime() - istMs(s)) / MIN
    assert.ok(Math.abs(off) <= 1, `${y}: ${off.toFixed(2)} min from ${s} IST`)
  }
})

test('Sun ingresses (sankrantis) 2026-2028 match Swiss Ephemeris Lahiri', () => {
  for (const [sign, ref] of [
    [0, '2026-04-14T09:32:39'], // Mesha
    [3, '2026-07-16T23:39:23'], // Karka
    [0, '2027-04-14T15:28:23'],
    [4, '2027-08-17T14:13:46'], // Simha
    [8, '2027-12-16T16:38:58'], // Dhanu
    [6, '2028-10-17T08:15:29'], // Tula
  ]) near(sun, sign * 30, ref, `Sun enters sign ${sign}`, 1, 2)
})

test('Moon ingresses 2026-2028 match Swiss Ephemeris Lahiri', () => {
  for (const [sign, ref] of [
    [8, '2026-03-11T22:00:26'],
    [0, '2027-01-15T23:51:19'],
    [1, '2027-06-03T16:37:57'],
    [9, '2028-02-22T02:36:46'],
  ]) near(moon, sign * 30, ref, `Moon enters sign ${sign}`, 1, 0.2)
})

test('Nakshatra and tithi boundaries match Swiss Ephemeris Lahiri', () => {
  for (const [n, ref] of [
    [19, '2026-05-06T15:53:53'], // Purva Ashadha
    [26, '2027-01-14T23:19:02'], // Revati
    [23, '2027-09-14T08:59:01'], // Shatabhisha
    [2, '2028-11-03T11:03:03'], // Krittika
  ]) near(moon, n * NAK, ref, `nakshatra ${n} begins`, 1, 0.2)
  // Tithis follow the Moon-Sun elongation, which no ayanamsa changes; checked all the same.
  for (const [n, ref] of [
    [0, '2026-02-17T17:31:10'],
    [7, '2027-01-15T14:13:59'],
    [1, '2027-08-03T11:51:53'],
    [15, '2028-03-11T06:36:03'],
  ]) near(elong, n * 12, ref, `tithi ${n + 1} begins`, 1, 0.3)
})

test('Sidereal longitudes of every graha and the Delhi ascendant match Swiss Ephemeris (kundli)', () => {
  const cases = [
    [Date.UTC(1990, 7, 15, 4, 30), { Sun: 118.37494, Moon: 48.63285, Mars: 27.4749, Mercury: 145.42975, Jupiter: 95.60214, Venus: 97.81712, Saturn: 266.14912, Rahu: 282.75463 }, 172.13658],
    [Date.UTC(2027, 0, 14, 15, 40, 30), { Sun: 270.00006, Moon: 345.52084, Mars: 136.08224, Mercury: 278.11123, Jupiter: 121.10923, Venus: 223.49222, Saturn: 344.7672, Rahu: 297.88333 }, 134.87032],
  ]
  for (const [t, bodies, asc] of cases) {
    const d = new Date(t)
    for (const [body, want] of Object.entries(bodies)) {
      // 10″ for the planets (a few seconds of Moon motion for ΔT); Rahu is the mean node.
      const tol = body === 'Rahu' ? 60 : 10
      const off = diff(sidereal(body, d), want) * 3600
      assert.ok(Math.abs(off) < tol, `${d.toISOString()} ${body}: ${off.toFixed(1)}″`)
    }
    // Ascendant: 2′ (the house formula uses the mean obliquity).
    const off = diff(ascendant(d, 28.6139, 77.209), asc) * 60
    assert.ok(Math.abs(off) < 2, `${d.toISOString()} ascendant: ${off.toFixed(2)}′`)
  }
})

test('lib/astro/ayanamsa.js: the client\'s mean ayanamsa is lib/astro\'s and the Swiss Ephemeris SEFLG_NONUT value', async () => {
  const { meanAyanamsaAt, meanAyanamsaT } = await import('@/lib/astro/ayanamsa.js')
  // Swiss Ephemeris SE_SIDM_LAHIRI with SEFLG_NONUT, 0h UT (pyswisseph 2.10.03).
  for (const [t, want] of [
    [Date.UTC(1900, 0, 1), 22.460530592],
    [Date.UTC(2000, 0, 1), 23.857073231],
    [Date.UTC(2000, 6, 1), 23.864033776],
    [Date.UTC(2100, 0, 1), 25.254268273],
  ]) assert.ok(Math.abs(meanAyanamsaAt(t) - want) * 3600 < 0.01, `${new Date(t).toISOString()}: ${meanAyanamsaAt(t)} vs ${want}`)
  // One source of truth: lib/astro's mean ayanamsa (TT) and the client's (UT for TT) agree
  // to 0.001″ from 1800 to 2200, and the true one differs only by the nutation (under 18″).
  for (let y = 1800; y <= 2200; y += 20) {
    const t = Date.UTC(y, 3, 1)
    assert.ok(Math.abs(meanAyanamsa(new Date(t)) - meanAyanamsaAt(t)) * 3600 < 0.001, String(y))
    assert.ok(Math.abs(ayanamsa(new Date(t)) - meanAyanamsaAt(t)) * 3600 < 18, String(y))
  }
  assert.equal(meanAyanamsaT(0), 23.85709235)
})

test('lib/astro/ayanamsa.js imports nothing (client code uses it), and no copy of the old linear formula is left', async () => {
  const fs = await import('node:fs')
  const src = fs.readFileSync(new URL('../../lib/astro/ayanamsa.js', import.meta.url), 'utf8')
  assert.ok(!/^\s*import\b/m.test(src), 'ayanamsa.js must stay dependency-free')
  for (const f of ['lib/zodiacLogic.js', 'components/WheelSky.js', 'lib/astro/index.js']) {
    const s = fs.readFileSync(new URL(`../../${f}`, import.meta.url), 'utf8')
    assert.ok(!s.includes('0.0139694') && !s.includes('23.853055'), `${f} still has the old linear ayanamsa`)
  }
})

test('siderealSunSlug (the finder and the Vedic hub calculator) matches the Swiss Ephemeris on Sankranti days', async () => {
  const { siderealSunSlug } = await import('@/lib/zodiacLogic.js')
  // Sign of the sidereal Sun at 12:00 IST, Swiss Ephemeris Lahiri. The first four the old
  // linear ayanamsa got wrong; the Makar Sankranti days of 2026-2028 on either side.
  for (const [date, slug] of [
    ['1974-10-17', 'virgo'], ['2013-10-17', 'virgo'], ['2039-02-13', 'capricorn'], ['2045-01-14', 'sagittarius'],
    ['2026-01-14', 'sagittarius'], ['2027-01-14', 'sagittarius'], ['2027-01-15', 'capricorn'], ['2028-01-15', 'capricorn'],
  ]) {
    const [y, m, d] = date.split('-').map(Number)
    assert.equal(siderealSunSlug(y, m, d), slug, date)
  }
})
