// Independent checks of the 2027 sky in lib/yearly/facts.js: each fact is recomputed here
// straight from astronomy-engine (its own search functions, or a plain scan written for this
// test, never lib/astro or lib/yearly), and compared with published ephemeris dates.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as A from 'astronomy-engine'
import { skyYear } from '../../lib/yearly/facts.js'

const DAY = 86400000
const IST = 330 * 60000
const istDay = (ms) => new Date(ms + IST).toISOString().slice(0, 10)
const lon = (body, ms) => A.Ecliptic(A.GeoVector(body, new Date(ms), true)).elon
const daysApart = (a, b) => Math.abs(Date.parse(a) - Date.parse(b)) / DAY

// Every instant in [from, to) where `f` changes sign (to the minute), by a daily scan + bisection.
function crossings(f, from, to) {
  const out = []
  for (let t = from; t < to; t += DAY) {
    if (Math.sign(f(t)) === Math.sign(f(t + DAY))) continue
    let a = t, b = t + DAY
    while (b - a > 60000) { const m = (a + b) / 2; if (Math.sign(f(m)) === Math.sign(f(a))) a = m; else b = m }
    out.push(b)
  }
  return out
}
const Y0 = Date.UTC(2027, 0, 1) - IST
const Y1 = Date.UTC(2028, 0, 1) - IST
const rate = (body) => (ms) => ((lon(body, ms + DAY / 2) - lon(body, ms - DAY / 2) + 540) % 360) - 180
// Signed distance past a sign cusp (degrees), wrapped to -180..180.
const past = (body, deg) => (ms) => ((lon(body, ms) - deg + 540) % 360) - 180

test('Jupiter enters Virgo on 26 July 2027 (India time) and stays in Leo before that', () => {
  const [at] = crossings(past('Jupiter', 150), Y0, Y1)
  assert.equal(istDay(at), '2027-07-26')
  const w = skyYear(2027, 'western')
  const ing = w.ingresses.find((e) => e.body === 'Jupiter' && e.to === 5)
  assert.ok(Math.abs(Date.parse(`${ing.at}:00+05:30`) - at) < 5 * 60000, `${ing.at} vs ${new Date(at).toISOString()}`)
  assert.deepEqual(w.segments.Jupiter.map((s) => [s.sign, s.from, s.to]), [[4, '2027-01-01', '2027-07-25'], [5, '2027-07-26', '2027-12-31']])
})

test('Saturn stays in tropical Aries all of 2027 (no cusp crossing at 0 or 30 degrees)', () => {
  assert.equal(crossings(past('Saturn', 0), Y0, Y1).length, 0)
  assert.equal(crossings(past('Saturn', 30), Y0, Y1).length, 0)
  for (let t = Y0; t < Y1; t += 15 * DAY) assert.ok(lon('Saturn', t) < 30 && lon('Saturn', t) >= 0)
})

test('stations: Mars retrograde 10 Jan - 1 Apr, Mercury three times, Jupiter direct 13 Apr, Saturn 9 Aug - 24 Dec, Venus none', () => {
  const published = {
    Mars: ['2027-01-10', '2027-04-01'],
    Mercury: ['2027-02-09', '2027-03-03', '2027-06-10', '2027-07-05', '2027-10-07', '2027-10-28'],
    Jupiter: ['2027-04-13'],
    Saturn: ['2027-08-09', '2027-12-24'],
    Venus: [],
  }
  for (const sys of ['western', 'vedic']) {
    const sky = skyYear(2027, sys)
    for (const [body, dates] of Object.entries(published)) {
      const mine = crossings(rate(body), Y0, Y1).map(istDay)
      assert.equal(mine.length, dates.length, `${body}: ${mine}`)
      mine.forEach((d, i) => assert.ok(daysApart(d, dates[i]) <= 1, `${body} ${d} vs published ${dates[i]}`))
      const theirs = sky.stations.filter((s) => s.body === body).map((s) => s.date)
      assert.deepEqual(theirs, mine, `${sys} ${body}`)
    }
  }
})

test('the 2027 eclipses: annular 6 Feb, penumbral 20/21 Feb, 18 Jul, total solar 2 Aug, penumbral 17 Aug', () => {
  const solar = []
  for (let e = A.SearchGlobalSolarEclipse(new Date(Y0)); e.peak.date < Y1; e = A.NextGlobalSolarEclipse(e.peak)) solar.push([istDay(e.peak.date.getTime()), e.kind, e.peak.date])
  const lunar = []
  for (let e = A.SearchLunarEclipse(new Date(Y0)); e.peak.date < Y1; e = A.NextLunarEclipse(e.peak)) lunar.push([istDay(e.peak.date.getTime()), e.kind])
  assert.deepEqual(solar.map((x) => x.slice(0, 2)), [['2027-02-06', 'annular'], ['2027-08-02', 'total']])
  assert.deepEqual(lunar, [['2027-02-21', 'penumbral'], ['2027-07-18', 'penumbral'], ['2027-08-17', 'penumbral']])
  // The total eclipse of 2 August 2027 peaks about 10:07 UT (NASA: greatest eclipse 10:07 TD).
  assert.ok(Math.abs(solar[1][2].getTime() - Date.UTC(2027, 7, 2, 10, 7)) < 10 * 60000, solar[1][2].toISOString())
  for (const sys of ['western', 'vedic']) {
    const mine = skyYear(2027, sys).eclipses.map((e) => [e.date, e.type, e.kind])
    assert.deepEqual(mine, [
      ['2027-02-06', 'solar', 'annular'], ['2027-02-21', 'lunar', 'penumbral'], ['2027-07-18', 'lunar', 'penumbral'],
      ['2027-08-02', 'solar', 'total'], ['2027-08-17', 'lunar', 'penumbral'],
    ], sys)
  }
  // The total eclipse is in tropical Leo (Sun near 9-10 degrees Leo) and sidereal Karka.
  assert.equal(skyYear(2027, 'western').eclipses[3].sign, 4)
  assert.equal(skyYear(2027, 'vedic').eclipses[3].sign, 3)
})

test('Vedic Rahu in Makara and Ketu in Karka all year: the Moon\'s true ascending nodes of 2027 agree', () => {
  // Lahiri ayanamsa for 2027, about 24.2 degrees (independent of lib/astro's formula to within 0.05).
  const aya = 24.2
  let n = 0
  for (let node = A.SearchMoonNode(new Date(Y0)); node.time.date < Y1; node = A.NextMoonNode(node)) {
    if (node.kind !== A.NodeEventKind.Ascending) continue
    const sid = (A.EclipticGeoMoon(node.time.date).lon - aya + 360) % 360
    // The true node swings about 1.5 degrees round the mean one; Rahu sits mid-Makara (270-300).
    assert.ok(sid > 271 && sid < 299, `true node at ${sid.toFixed(2)} on ${node.time.date.toISOString()}`)
    n++
  }
  assert.ok(n >= 13)
  const v = skyYear(2027, 'vedic')
  assert.deepEqual(v.segments.Rahu.map((s) => s.sign), [9])
  assert.deepEqual(v.segments.Ketu.map((s) => s.sign), [3])
})

test('Vedic Saturn: into Mesha on 3 June 2027 and back into Meena on 20 October (published Shani gochar dates)', () => {
  // Deliberately not lib/astro's: the old linear Lahiri formula (15″ off), ample at day level.
  const aya = (ms) => 23.853055 + ((ms - Date.UTC(2000, 0, 1, 12)) / (365.25 * DAY)) * 0.0139694
  const sid = (ms) => ((lon('Saturn', ms) - aya(ms) + 540) % 360) - 180
  const days = crossings(sid, Y0, Y1).map(istDay)
  assert.deepEqual(days, ['2027-06-03', '2027-10-20'])
  const v = skyYear(2027, 'vedic').ingresses.filter((e) => e.body === 'Saturn').map((e) => [e.date, e.to])
  assert.deepEqual(v, [['2027-06-03', 0], ['2027-10-20', 11]])
})
