// "Your month ahead" (docs/YEARLY_2027.md "Push"): the sign reminder's morning on the 1st
// carries the month's line from the yearly plan, only when the language's yearly texts are
// ready, with the normal line as the fallback. No new kind, row or query.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import en from '../../content/yearly/en.js'
import hi from '../../content/yearly/hi.js'
import bn from '../../content/yearly/bn.js'
const T = await import('@/lib/push/signText.js')
const S = await import('@/lib/push/server.js')
const { monthAheadDay } = await import('@/lib/push/policy.js')

const TEXT = { en, hi, bn }
const at = (key, hhmm = '07:30') => Date.parse(`${key}T${hhmm}:00+05:30`)
const SIGNS = ['aries', 'taurus', 'gemini', 'cancer', 'leo', 'virgo', 'libra', 'scorpio', 'sagittarius', 'capricorn', 'aquarius', 'pisces']

test('monthAheadDay: the 1st; for cooling devices whose 1st is not a morning day, the 2nd', () => {
  const tz = 'Asia/Kolkata'
  for (let m = 1; m <= 12; m++) {
    const d1 = `2027-${String(m).padStart(2, '0')}-01`, d2 = `2027-${String(m).padStart(2, '0')}-02`
    assert.equal(monthAheadDay(at(d1), tz, false), true)
    assert.equal(monthAheadDay(at(d2), tz, false), false)
    // A cooling device gets exactly one of the two (the one that is its morning day).
    const num = (k) => Math.round(Date.parse(`${k}T00:00:00Z`) / 864e5)
    const c1 = monthAheadDay(at(d1), tz, true), c2 = monthAheadDay(at(d2), tz, true)
    assert.equal(c1 + c2, 1, d1)
    assert.equal(c1 ? num(d1) % 2 : num(d2) % 2, 0)
  }
  assert.equal(monthAheadDay(at('2027-03-15'), tz, true), false)
})

test('not ready: the normal morning line, and its usual link', () => {
  T.__setYearly(() => null)
  const r = T.signMorning('aries', 'en', 'Asia/Kolkata', at('2027-02-01'), null, { monthAhead: true })
  assert.ok(r && !r.month && r.key === '2027-02-01')
  const p = S.payloadFor('morning', 'en', { sign: 'aries', signText: r })
  assert.match(p.url, /^\/horoscope\?sign=aries&day=2027-02-01&source=push-morning$/)
  T.__setYearly()
})

test('ready: the month title (+ Lean into when it fits), ≤110 characters, linking to the month section', () => {
  T.__setYearly((l) => TEXT[l])
  for (const l of ['en', 'hi', 'bn']) {
    for (const slug of SIGNS) for (let m = 1; m <= 12; m++) {
      const key = `2027-${String(m).padStart(2, '0')}-01`
      const r = T.composeSignMonth(slug, l, 'Asia/Kolkata', at(key))
      assert.ok([...r.body].length <= 110, `${l} ${slug} ${key}: ${r.body}`)
      assert.ok(!/[{}]/.test(r.title + r.body), r.title)
      assert.equal(r.month, `m${String(m).padStart(2, '0')}`)
    }
  }
  const r = T.signMorning('aries', 'hi', 'Asia/Kolkata', at('2027-08-01'), new Map(), { monthAhead: true })
  assert.equal(r.title.startsWith('मेष'), true, r.title)
  const p = S.payloadFor('morning', 'hi', { sign: 'aries', signText: r })
  assert.equal(p.url, '/hi/horoscope/2027/aries?source=push-month#m08')
  assert.equal(p.kind, 'morning')
  // Not the 1st: never the month line.
  const d = T.signMorning('aries', 'en', 'Asia/Kolkata', at('2027-08-05'), null, { monthAhead: false })
  assert.ok(!d.month)
  // A year without yearly pages falls back.
  const y = T.signMorning('aries', 'en', 'Asia/Kolkata', at('2029-01-01'), null, { monthAhead: true })
  assert.ok(!y.month)
  T.__setYearly()
})
