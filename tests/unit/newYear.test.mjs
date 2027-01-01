// The New Year 2027 wish (lib/newYear.js): shown 1–10 January 2027 in India time, both
// ends included, and the inline pre-paint guard agrees with the server check to the minute.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import vm from 'node:vm'
import { NEW_YEAR, NEW_YEAR_START, NEW_YEAR_END, NEW_YEAR_SCRIPT, newYearActive } from '@/lib/newYear.js'

const ist = (s) => Date.parse(`${s}:00+05:30`)
const CASES = [
  ['2026-12-31T23:59', false],
  ['2027-01-01T00:00', true],
  ['2027-01-05T12:00', true],
  ['2027-01-10T23:59', true],
  ['2027-01-11T00:00', false],
  ['2028-01-05T12:00', false],
]

// Runs the inline script with a given clock and storage; true when it leaves the wish shown.
function scriptShows(now, stored = null, storageThrows = false) {
  const attrs = new Set()
  const sandbox = {
    Date: { now: () => now },
    document: { documentElement: { setAttribute: (k) => attrs.add(k) } },
    localStorage: { getItem: () => { if (storageThrows) throw new Error('blocked'); return stored } },
  }
  vm.runInNewContext(NEW_YEAR_SCRIPT, sandbox)
  return !attrs.has('data-ny-off')
}

test('newYearActive: the window is 1 Jan 00:00 to 10 Jan 23:59 India time', () => {
  for (const [t, want] of CASES) assert.equal(newYearActive(ist(t)), want, t)
  // 31 Dec 18:30 UTC is already 1 January in India.
  assert.equal(newYearActive(Date.parse('2026-12-31T18:30:00Z')), true)
  assert.equal(newYearActive(Date.parse('2026-12-31T18:29:59Z')), false)
})

test('the window instants match the day keys', () => {
  assert.equal(NEW_YEAR_START, ist('2027-01-01T00:00'))
  assert.equal(NEW_YEAR_END, ist('2027-01-11T00:00'))
  assert.equal(newYearActive(NEW_YEAR_START - 1), false)
  assert.equal(newYearActive(NEW_YEAR_START), true)
  assert.equal(newYearActive(NEW_YEAR_END - 1), true)
  assert.equal(newYearActive(NEW_YEAR_END), false)
})

test('the pre-paint guard hides the wish outside the window, even on a stale page', () => {
  for (const [t, want] of CASES) assert.equal(scriptShows(ist(t)), want, t)
  assert.equal(scriptShows(NEW_YEAR_END - 1), true)
  assert.equal(scriptShows(NEW_YEAR_END), false)
})

test('the pre-paint guard remembers a close, and survives blocked storage', () => {
  const now = ist('2027-01-02T09:00')
  assert.equal(scriptShows(now, 'closed'), false)
  assert.equal(scriptShows(now, 'seen'), true)
  assert.equal(scriptShows(now, null, true), true)
  assert.equal(scriptShows(ist('2027-01-11T00:00'), null, true), false)
})

test('the link is set in one place and points at the horoscope', () => {
  assert.match(NEW_YEAR.href, /^\/horoscope(\/2027|\?period=yearly)$/)
})
