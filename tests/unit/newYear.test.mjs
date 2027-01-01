// The New Year 2027 wish (lib/newYear.js): shown 1–10 January 2027 in India time, both
// ends included, and the inline pre-paint guard agrees with the server check to the minute.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import vm from 'node:vm'
import { NEW_YEAR, NEW_YEAR_START, NEW_YEAR_END, NEW_YEAR_SCRIPT, newYearActive, newYearOff } from '@/lib/newYear.js'

const ist = (s) => Date.parse(`${s}:00+05:30`)
const CASES = [
  ['2026-12-31T23:59', false],
  ['2027-01-01T00:00', true],
  ['2027-01-05T12:00', true],
  ['2027-01-10T23:59', true],
  ['2027-01-11T00:00', false],
  ['2028-01-05T12:00', false],
]

// Runs the inline script with a given clock and storage; returns the <html> attributes it set.
function runScript(now, stored = null, storageThrows = false, mySign = null) {
  const attrs = new Set()
  const sandbox = {
    Date: { now: () => now },
    document: { documentElement: { setAttribute: (k) => attrs.add(k) } },
    localStorage: {
      getItem: (k) => {
        if (storageThrows) throw new Error('blocked')
        return k === NEW_YEAR.storageKey ? stored : k === 'zs.mySign' ? mySign : null
      },
    },
  }
  vm.runInNewContext(NEW_YEAR_SCRIPT, sandbox)
  return attrs
}
// True when the script leaves the wish shown.
const scriptShows = (...a) => !runScript(...a).has('data-ny-off')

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

test('newYearOff (client navigation) agrees with the pre-paint script everywhere', () => {
  const times = [...CASES.map(([t]) => ist(t)), NEW_YEAR_START - 1, NEW_YEAR_START, NEW_YEAR_END - 1, NEW_YEAR_END]
  for (const now of times) {
    for (const stored of [null, 'seen', 'closed']) {
      assert.equal(!newYearOff(now, stored), scriptShows(now, stored), `${new Date(now).toISOString()} ${stored}`)
    }
    // Blocked storage: the client reads undefined, the script reads nothing.
    assert.equal(!newYearOff(now, undefined), scriptShows(now, null, true))
  }
  // Inside the window, only a close turns it off.
  assert.equal(newYearOff(ist('2027-01-03T10:00'), 'closed'), true)
  assert.equal(newYearOff(ist('2027-01-03T10:00'), 'seen'), false)
})

test('the pre-paint script marks a returning visitor before the badge paints', () => {
  const now = ist('2027-01-02T09:00')
  assert.equal(runScript(now, null, false, JSON.stringify({ slug: 'leo', v: 1 })).has('data-mysign'), true)
  assert.equal(runScript(now, null, false, null).has('data-mysign'), false)
  assert.equal(runScript(now, null, true, 'x').has('data-mysign'), false)
  // Only a Western value counts (lib/mySign.js getMySign); older values have no sys.
  assert.equal(runScript(now, null, false, JSON.stringify({ slug: 'leo', v: 1, sys: 'tropical', from: 'sidereal' })).has('data-mysign'), true)
  assert.equal(runScript(now, null, false, JSON.stringify({ slug: 'leo', v: 1, sys: 'sidereal' })).has('data-mysign'), false)
  assert.equal(runScript(now, null, false, 'not json').has('data-mysign'), false)
})

test('the link is set in one place and points at the horoscope', () => {
  assert.match(NEW_YEAR.href, /^\/horoscope\/2027$/)
})
