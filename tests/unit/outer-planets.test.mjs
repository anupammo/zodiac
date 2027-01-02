// Jupiter and Saturn in lib/astro against the Swiss Ephemeris (pyswisseph 2.10.03 with the
// DE431 files sepl_18/semo_18; default apparent positions, true ecliptic and equinox of date;
// sidereal = SE_SIDM_LAHIRI). astronomy-engine alone was up to 13″ off for Saturn (its 2027
// ingresses 35 and 53 minutes away); lib/astro/vsopOuter.js adds the missing VSOP87B terms.
import test from 'node:test'
import assert from 'node:assert/strict'
import * as A from 'astronomy-engine'
import { readFileSync } from 'node:fs'
import { tropical, sidereal, ayanamsa, norm } from '@/lib/astro'
import { skyYear } from '@/lib/yearly/facts.js'

const MIN = 60000
const diff = (a, b) => ((a - b + 540) % 360) - 180

// [body, instant (UTC) the Swiss Ephemeris puts the sidereal ingress at, sign from, sign to]
const INGRESSES = [
  ['Saturn', '2025-03-29T16:15:09Z', 10, 11],
  ['Saturn', '2027-06-02T23:58:14Z', 11, 0],
  ['Saturn', '2027-10-20T01:42:08Z', 0, 11],
  ['Saturn', '2028-02-23T13:53:56Z', 11, 0],
  ['Saturn', '2029-08-08T07:01:59Z', 0, 1],
  ['Saturn', '2029-10-05T11:22:47Z', 1, 0],
  ['Saturn', '2030-04-17T03:37:46Z', 0, 1],
  ['Jupiter', '2025-05-14T17:06:48Z', 1, 2],
  ['Jupiter', '2025-10-18T14:18:54Z', 2, 3],
  ['Jupiter', '2025-12-05T11:54:46Z', 3, 2],
  ['Jupiter', '2026-06-01T20:20:17Z', 2, 3],
  ['Jupiter', '2026-10-31T06:32:43Z', 3, 4],
  ['Jupiter', '2027-01-24T20:01:28Z', 4, 3],
  ['Jupiter', '2027-06-25T23:49:12Z', 3, 4],
  ['Jupiter', '2027-11-26T13:14:55Z', 4, 5],
  ['Jupiter', '2028-02-28T13:47:05Z', 5, 4],
  ['Jupiter', '2028-07-24T10:06:51Z', 4, 5],
  ['Jupiter', '2028-12-26T08:09:35Z', 5, 6],
  ['Jupiter', '2029-03-29T09:02:07Z', 6, 5],
  ['Jupiter', '2029-08-24T19:31:28Z', 5, 6],
  ['Jupiter', '2030-01-24T20:25:00Z', 6, 7],
  ['Jupiter', '2030-05-01T08:47:04Z', 7, 6],
  ['Jupiter', '2030-09-22T20:56:07Z', 6, 7],
]

// [body, 00:00 UTC on, tropical longitude, sidereal longitude] (degrees)
const LONGITUDES = [
  ['Saturn', '2025-01-01', 344.524071, 320.317673],
  ['Jupiter', '2025-01-01', 73.215461, 49.009063],
  ['Saturn', '2025-07-01', 1.810155, 337.596065],
  ['Jupiter', '2025-07-01', 94.816141, 70.602052],
  ['Saturn', '2026-01-01', 356.167242, 331.945432],
  ['Jupiter', '2026-01-01', 111.357593, 87.135783],
  ['Saturn', '2026-07-01', 14.186746, 349.957212],
  ['Jupiter', '2026-07-01', 120.161629, 95.932095],
  ['Saturn', '2027-01-01', 8.332062, 344.094865],
  ['Jupiter', '2027-01-01', 146.442204, 122.205007],
  ['Saturn', '2027-07-01', 26.551654, 2.307021],
  ['Jupiter', '2027-07-01', 145.128203, 120.88357],
  ['Saturn', '2028-01-01', 21.0785, 356.826165],
  ['Jupiter', '2028-01-01', 177.307114, 153.054779],
  ['Saturn', '2028-07-01', 38.983062, 14.72348],
  ['Jupiter', '2028-07-01', 170.789836, 146.530253],
  ['Saturn', '2029-01-01', 34.435514, 10.168516],
  ['Jupiter', '2029-01-01', 204.959397, 180.692398],
  ['Saturn', '2029-07-01', 51.328413, 27.054341],
  ['Jupiter', '2029-07-01', 197.941009, 173.666938],
  ['Saturn', '2030-01-01', 48.397786, 24.116752],
  ['Jupiter', '2030-01-01', 230.574521, 206.293488],
  ['Saturn', '2030-07-01', 63.650276, 39.362381],
  ['Jupiter', '2030-07-01', 228.060969, 203.773075],
]

// When the sidereal longitude crosses the sign boundary of an ingress, near `t` (ms).
function crossing(body, from, to, t) {
  const forward = (from + 1) % 12 === to
  const target = (forward ? to : from) * 30
  const f = (ms) => diff(sidereal(body, new Date(ms)), target)
  let a = t - 864e5
  let b = t + 864e5
  const fa = f(a)
  assert.notEqual(Math.sign(fa), Math.sign(f(b)), `${body} ${from}→${to}: no crossing within a day`)
  while (b - a > 1000) {
    const m = (a + b) / 2
    if (Math.sign(f(m)) === Math.sign(fa)) a = m
    else b = m
  }
  return (a + b) / 2
}

test('Jupiter and Saturn longitudes are within 1.5″ of the Swiss Ephemeris, 2025–2030', () => {
  for (const [body, day, trop, sid] of LONGITUDES) {
    const d = new Date(`${day}T00:00:00Z`)
    const et = diff(tropical(body, d), trop) * 3600
    const es = diff(sidereal(body, d), sid) * 3600
    assert.ok(Math.abs(et) < 1.5, `${body} ${day} tropical off by ${et.toFixed(2)}″`)
    assert.ok(Math.abs(es) < 1.5, `${body} ${day} sidereal off by ${es.toFixed(2)}″`)
  }
})

test('Saturn and Jupiter sidereal ingresses 2025–2030 land within 3 minutes of the Swiss Ephemeris', () => {
  for (const [body, at, from, to] of INGRESSES) {
    const t = Date.parse(at)
    const off = (crossing(body, from, to, t) - t) / MIN
    assert.ok(Math.abs(off) < 3, `${body} ${from}→${to} ${at}: ${off.toFixed(1)} min`)
  }
})

test('the 2027 Vedic sky has Saturn into Mesha at 05:28 IST on 3 June and back into Meena at 07:12 IST on 20 October', () => {
  const saturn = skyYear(2027, 'vedic').ingresses.filter((x) => x.body === 'Saturn').map((x) => [x.at, x.from, x.to])
  assert.deepEqual(saturn, [['2027-06-03T05:28', 11, 0], ['2027-10-20T07:12', 0, 11]])
})

test('the added terms fix what astronomy-engine alone gets wrong (Saturn ~10″ in 2027)', () => {
  const d = new Date('2027-10-20T01:42:08Z')
  const raw = norm(A.Ecliptic(A.GeoVector('Saturn', d, true)).elon - ayanamsa(d))
  // At the Swiss Ephemeris instant the sidereal longitude is exactly 0°.
  assert.ok(Math.abs(diff(raw, 0)) * 3600 > 5, 'astronomy-engine alone is several arcseconds off')
  assert.ok(Math.abs(diff(sidereal('Saturn', d), 0)) * 3600 < 0.5)
})

test('other bodies are untouched', () => {
  const d = new Date('2027-06-03T00:00:00Z')
  for (const body of ['Mercury', 'Venus', 'Mars']) assert.equal(tropical(body, d), A.Ecliptic(A.GeoVector(body, d, true)).elon)
})

test('astronomy-engine is the 2.1.19 that lib/astro/vsopOuter.js was generated against', () => {
  // vsopOuter.js holds only the VSOP87B terms astronomy-engine 2.1.19 leaves out. A release with
  // terms of its own would count some twice: rerun tools/vsop-outer.mjs before upgrading.
  const pkg = JSON.parse(readFileSync(new URL('../../node_modules/astronomy-engine/package.json', import.meta.url), 'utf8'))
  assert.equal(pkg.version, '2.1.19', 'astronomy-engine changed: regenerate lib/astro/vsopOuter.js with tools/vsop-outer.mjs')
})
