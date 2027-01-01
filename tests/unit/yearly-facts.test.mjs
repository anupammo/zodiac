// The yearly forecast's data and plan (lib/yearly/facts.js, lib/yearly/compose.js planSign):
// the 2027 sky agrees with the published sky explainers, every sign-year is well formed,
// and the plan never repeats a paragraph on one page.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { skyYear, signYear, allSignYears } from '../../lib/yearly/facts.js'
import { planSign } from '../../lib/yearly/compose.js'
import { EXPLAINERS } from '../../lib/sky/explainers.js'

const MIN = 60000
const close = (a, b, mins) => Math.abs(Date.parse(`${a}:00+05:30`) - Date.parse(`${b}:00+05:30`)) <= mins * MIN

test('2027 stations and eclipses match the sky explainers', () => {
  const merc = EXPLAINERS['mercury-retrograde-february-2027'].facts
  const lunar = EXPLAINERS['lunar-eclipse-february-2027'].facts
  for (const sys of ['western', 'vedic']) {
    const sky = skyYear(2027, sys)
    const r = sky.stations.find((s) => s.body === 'Mercury' && s.type === 'retro')
    const d = sky.stations.find((s) => s.body === 'Mercury' && s.type === 'direct')
    assert.ok(close(r.at, merc.retro, 2), `${sys} Mercury retro ${r.at} vs ${merc.retro}`)
    assert.ok(close(d.at, merc.direct, 2), `${sys} Mercury direct ${d.at} vs ${merc.direct}`)
    const e = sky.eclipses.find((x) => x.type === 'lunar')
    assert.ok(close(e.at, lunar.peak, 5), `${sys} lunar eclipse ${e.at} vs ${lunar.peak}`)
    assert.equal(e.sign, sys === 'vedic' ? lunar.moonSidereal : lunar.moonTropical)
    assert.equal(sky.eclipses.find((x) => x.type === 'solar').kind, lunar.solar.kind)
  }
})

test('2027 slow bodies: tropical Saturn in Aries all year, Jupiter Leo then Virgo; Vedic Saturn into Mesha and back', () => {
  const w = skyYear(2027, 'western')
  assert.deepEqual(w.segments.Saturn.map((s) => s.sign), [0])
  assert.deepEqual(w.segments.Jupiter.map((s) => s.sign), [4, 5])
  const v = skyYear(2027, 'vedic')
  assert.deepEqual(v.segments.Saturn.map((s) => s.sign), [11, 0, 11])
  assert.deepEqual(v.segments.Rahu.map((s) => s.sign), [9])
  assert.deepEqual(v.segments.Ketu.map((s) => s.sign), [3])
  // The Vedic Sun enters Makara on 14 January (Makar Sankranti; lib/astro's ayanamsa puts it ~10 min early).
  const sank = v.ingresses.find((e) => e.body === 'Sun' && e.to === 9)
  assert.ok(close(sank.at, EXPLAINERS['makar-sankranti-january-2027'].facts.ingress, 20), sank.at)
})

test('every sign-year: twelve different Sun houses, a full energy scale, best and pace months apart', () => {
  for (const sy of allSignYears(2027)) {
    const id = `${sy.system} ${sy.slug}`
    assert.equal(new Set(sy.months.map((m) => m.sun.house)).size, 12, `${id}: Sun houses repeat`)
    assert.deepEqual([...sy.energy].sort(), [1, 1, 2, 2, 3, 3, 3, 3, 4, 4, 5, 5], id)
    assert.equal(sy.best.length, 3)
    assert.equal(sy.pace.length, 2)
    assert.ok(!sy.best.some((m) => sy.pace.includes(m)), id)
    for (const m of sy.months) for (const x of [...m.ingresses, ...m.stations, ...m.eclipses]) assert.ok(x.house >= 1 && x.house <= 12, id)
  }
})

test('the plan: two paragraphs a month, never the same text twice on a page, same plan every run', () => {
  for (const sy of allSignYears(2027)) {
    const plan = planSign(sy)
    const seen = new Set()
    for (const m of plan.months) {
      assert.equal(m.paras.length, 2, `${sy.system} ${sy.slug} ${m.key}`)
      for (const p of m.paras) {
        const k = `${p.pool}.${p.body}.${p.house}.${p.v}`
        assert.ok(!seen.has(k), `${sy.system} ${sy.slug} ${m.key}: ${k} repeats`)
        seen.add(k)
      }
      assert.notEqual(m.lean[0], m.gentle[0])
    }
    assert.deepEqual(planSign(signYear(2027, sy.system, sy.slug)), plan)
  }
})
