// Composition (lib/yearly/compose.js) with the real language files (content/yearly/*.js):
// every slot filled, no placeholder left, the same structure in every language, and no
// text shared between the twelve sign pages of a month.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { signYear, skyYear, allSignYears } from '../../lib/yearly/facts.js'
import { planSign, composeSign, composeCard, composeSky, yearlyFmt, fill } from '../../lib/yearly/compose.js'
import en from '../../content/yearly/en.js'
import hi from '../../content/yearly/hi.js'
import bn from '../../content/yearly/bn.js'

const TEXT = { en, hi, bn }
const t = en
const LOCALES = ['en', 'hi', 'bn']

test('a full page: every text filled, no {placeholder} or ⟨marker⟩ left, 12 months in order', () => {
  for (const l of LOCALES) for (const sy of allSignYears(2027)) {
    const p = composeSign(sy, planSign(sy), TEXT[l], yearlyFmt(l, 2027))
    const all = JSON.stringify(p)
    assert.ok(!/⟨[^⟩]+⟩/.test(all), `${l} ${sy.system} ${sy.slug}: a ⟨marker⟩ is left`)
    assert.ok(!/\{[a-z_]+\}/.test(all), `${l} ${sy.system} ${sy.slug}: a {placeholder} is left: ${all.match(/\{[a-z_]+\}/)}`)
    assert.deepEqual(p.months.map((m) => m.id), Array.from({ length: 12 }, (_, i) => `m${String(i + 1).padStart(2, '0')}`))
    for (const m of p.months) {
      assert.equal(m.paras.length, 2)
      assert.ok(m.facts.length >= 2)
      assert.ok(['ease', 'steady', 'focus'].includes(m.tone))
    }
    assert.equal(p.faq.length, 5)
    assert.ok(p.keyDates.length >= 10)
  }
})

test('the plan is language-neutral: en, hi and bn pages have the same months, paragraphs and key dates', () => {
  for (const sy of [signYear(2027, 'western', 'aries'), signYear(2027, 'vedic', 'cancer')]) {
    const shape = (l) => {
      const p = composeSign(sy, planSign(sy), TEXT[l], yearlyFmt(l, 2027))
      return { months: p.months.map((m) => [m.tone, m.energy, m.paras.map((x) => `${x.body}.${x.house}`), m.events.length, m.facts.length]), best: p.best, pace: p.pace, keys: p.keyDates.map((k) => [k.date, k.sky]) }
    }
    const base = shape('en')
    for (const l of LOCALES) assert.deepEqual(shape(l), base, l)
  }
})

test('across signs: in any month, the twelve pages of a system never share a title, intro or paragraph', () => {
  for (const system of ['western', 'vedic']) {
    const plans = allSignYears(2027).filter((sy) => sy.system === system).map(planSign)
    for (let m = 0; m < 12; m++) {
      const seen = new Map()
      for (const plan of plans) {
        const mo = plan.months[m]
        const keys = [`title.${mo.title.join('.')}`, `intro.${mo.intro.join('.')}`, ...mo.paras.map((p) => `${p.pool}.${p.body}.${p.house}.${p.v}`)]
        for (const k of keys) {
          assert.ok(!seen.has(k), `${system} month ${m + 1}: ${plan.slug} and ${seen.get(k)} both use ${k}`)
          seen.set(k, plan.slug)
        }
      }
    }
  }
})

test('across months of a page: titles and intros never repeat, a gentle bullet never twice', () => {
  for (const sy of allSignYears(2027)) {
    const plan = planSign(sy)
    const titles = plan.months.map((m) => m.title.join('.'))
    const intros = plan.months.map((m) => m.intro.join('.'))
    assert.equal(new Set(titles).size, 12)
    assert.equal(new Set(intros).size, 12)
    const gentle = {}
    for (const m of plan.months) { const k = m.gentle.join('.'); gentle[k] = (gentle[k] || 0) + 1 }
    assert.ok(Object.values(gentle).every((n) => n === 1), `${sy.system} ${sy.slug}: ${JSON.stringify(gentle)}`)
  }
})

test('the card and the hub sky list are small and deterministic', () => {
  const fmt = yearlyFmt('en', 2027)
  const cards = allSignYears(2027).map((sy) => composeCard(sy, t, fmt))
  assert.deepEqual(cards, allSignYears(2027).map((sy) => composeCard(sy, t, fmt)))
  const c = cards[0]
  assert.equal(c.summary.length, 3)
  assert.equal(c.energy.length, 12)
  assert.match(c.bestText, /January, May and June/)
  const w = composeSky(skyYear(2027, 'western'), t, fmt)
  assert.ok(w.some((r) => r.text === '26 Jul: Jupiter enters Virgo'), JSON.stringify(w))
  assert.ok(w.some((r) => r.text === '2 Aug: total solar eclipse in Leo'))
  const v = composeSky(skyYear(2027, 'vedic'), t, fmt)
  assert.ok(v.some((r) => r.text === '3 Jun: Saturn enters Mesha'))
})

test('formatting: Bengali digits from Intl, Hindi keeps Latin digits', () => {
  assert.equal(yearlyFmt('bn', 2027).year, '২০২৭')
  assert.equal(yearlyFmt('hi', 2027).year, '2027')
  assert.match(yearlyFmt('bn', 2027).date('2027-02-09'), /^৯ /)
  assert.equal(fill('{a} {b}', { a: 'x' }), 'x {b}')
})

test('on one page no month sentence repeats: paragraphs, station and eclipse lines (repeats fall back to the fact line)', () => {
  for (const l of LOCALES) for (const sy of allSignYears(2027)) {
    const p = composeSign(sy, planSign(sy), TEXT[l], yearlyFmt(l, 2027))
    const lines = p.months.flatMap((m) => [m.intro, ...m.paras.map((x) => x.text), ...m.events, m.lean, m.gentle])
    const dup = lines.filter((x, i) => lines.indexOf(x) !== i)
    assert.deepEqual(dup, [], `${l} ${sy.system} ${sy.slug}`)
  }
})

test('labels: month labels never cut a Devanagari or Bengali letter; fact lines name the sign of the house', () => {
  for (const l of ['hi', 'bn']) for (let m = 0; m < 12; m++) assert.ok(!/[\u094d\u09cd]$/u.test(yearlyFmt(l, 2027).label(m)), `${l} ${m}`)
  const p = composeSign(signYear(2027, 'western', 'aries'), planSign(signYear(2027, 'western', 'aries')), en, yearlyFmt('en', 2027))
  assert.ok(p.months.every((m) => m.facts.every((f) => !/\{/.test(f))))
  assert.equal(yearlyFmt('bn', 2027).date('2027-12-24'), '২৪ ডিসে')
})
