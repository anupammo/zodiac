// Composition (lib/yearly/compose.js) with the real language files (content/yearly/*.js):
// every slot filled, no placeholder left, the same structure in every language, and no
// text shared between the twelve sign pages of a month.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { signYear, skyYear, allSignYears } from '../../lib/yearly/facts.js'
import { planSign, composeSign, composeCard, composeSky, yearlyFmt, fill, signVars, stationLine, BACK_N } from '../../lib/yearly/compose.js'
import en from '../../content/yearly/en.js'
import hi from '../../content/yearly/hi.js'
import bn from '../../content/yearly/bn.js'
import { LOCALE_SLACK } from '../../content/yearly/schema.js'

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

// Sentences of a text (Latin, Devanagari danda and Bengali sentence ends), longer than 25 characters.
const sentences = (x) => x.split(/(?<=[.!?।])\s+/).map((y) => y.trim()).filter((y) => y.length > 25)

test('on one page no sentence repeats: headline, summary, themes, FAQ answers and every month', () => {
  for (const l of LOCALES) for (const sy of allSignYears(2027)) {
    const p = composeSign(sy, planSign(sy), TEXT[l], yearlyFmt(l, 2027))
    const lines = p.months.flatMap((m) => [m.intro, ...m.paras.map((x) => x.text), ...m.events, m.lean, m.gentle])
    const dup = lines.filter((x, i) => lines.indexOf(x) !== i)
    assert.deepEqual(dup, [], `${l} ${sy.system} ${sy.slug}`)
    const all = [p.headline, ...p.summary, ...Object.values(p.themes), ...p.faq.map((x) => x[1]), ...lines].flatMap(sentences)
    const rep = all.filter((x, i) => all.indexOf(x) !== i)
    assert.deepEqual(rep, [], `${l} ${sy.system} ${sy.slug}: a sentence repeats`)
  }
})

test('a month\'s story never repeats its own "In the sky" list: third stations and second eclipses have texts', () => {
  for (const l of LOCALES) for (const sy of allSignYears(2027)) {
    const p = composeSign(sy, planSign(sy), TEXT[l], yearlyFmt(l, 2027))
    for (const m of p.months) for (const e of m.events) assert.ok(!m.facts.includes(e), `${l} ${sy.system} ${sy.slug} ${m.key}: "${e}" is also a fact line`)
    // October's Mercury retrograde (the year's third) is told on every page, and the Vedic
    // 17 Aug lunar eclipse (the second in Makara) too.
    assert.equal(p.months[9].events.length, 2, `${l} ${sy.system} ${sy.slug} October`)
    if (sy.system === 'vedic') assert.equal(p.months[7].events.length, 3, `${l} vedic ${sy.slug} August`)
  }
})

test('retrograde moves read as a return: re-entries and Mars retrograde mid-month use the back texts', () => {
  let checked = 0
  for (const sy of allSignYears(2027)) {
    const plan = planSign(sy)
    const backUses = {}
    for (const [k, m] of sy.months.entries()) {
      const mid = `${m.key}-15`
      for (const x of plan.months[k].paras) {
        if (x.pool === 'back') backUses[x.body] = (backUses[x.body] || 0) + 1
        const reentry = m.ingresses.some((e) => e.retro && e.body === x.body && e.house === x.house && ['Mars', 'Jupiter', 'Saturn'].includes(e.body))
        const marsRetro = x.body === 'Mars' && m.retro.some((w) => w.body === 'Mars' && w.from <= mid && w.to >= mid)
        if ((reentry || marsRetro) && (backUses[x.body] || 0) <= BACK_N[x.body]) {
          checked++
          assert.equal(x.pool, 'back', `${sy.system} ${sy.slug} ${m.key}: ${x.body} in the ${x.house}th reads as a forward move`)
        }
      }
    }
  }
  assert.ok(checked >= 48, `only ${checked} retrograde paragraphs`)
  // The reviewers' cases: Western Aries in February (Mars back into Leo), Vedic Jupiter back
  // into Karka in January, Vedic Saturn back into Meena in October.
  const text = (sys, slug, m, l = 'en') => { const sy = signYear(2027, sys, slug); return composeSign(sy, planSign(sy), TEXT[l], yearlyFmt(l, 2027)).months[m].paras.map((x) => x.text).join(' ') }
  assert.match(text('western', 'aries', 1), /Mars is moving backward through your 5th house|retrograde in your 5th|backward in your 5th/)
  assert.doesNotMatch(text('western', 'aries', 1), /adding fire/)
  assert.match(text('vedic', 'aries', 0), /Jupiter (moves back into|is retrograde, it returns to) your 4th house/)
  assert.match(text('vedic', 'aries', 9), /Saturn (returns to|steps back into) your 12th house/)
})

test('across sign pages: each house text is spread evenly (an intro or lean line on at most 4 of the 12 pages, was up to 8)', () => {
  for (const l of LOCALES) for (const system of ['western', 'vedic']) {
    const pages = allSignYears(2027).filter((sy) => sy.system === system).map((sy) => composeSign(sy, planSign(sy), TEXT[l], yearlyFmt(l, 2027)))
    const spread = (pick) => {
      const n = new Map()
      for (const p of pages) for (const x of new Set(p.months.flatMap(pick).flatMap(sentences))) n.set(x, (n.get(x) || 0) + 1)
      return Math.max(...n.values())
    }
    assert.ok(spread((m) => [m.intro]) <= 4, `${l} ${system}: an intro sentence on ${spread((m) => [m.intro])} pages`)
    assert.ok(spread((m) => [m.lean]) <= 4, `${l} ${system}: a lean line on ${spread((m) => [m.lean])} pages`)
    assert.ok(spread((m) => [m.gentle]) <= 7, `${l} ${system}: a gentle line on ${spread((m) => [m.gentle])} pages`)
    assert.ok(spread((m) => m.paras.map((x) => x.text)) <= 7, `${l} ${system}: a paragraph sentence on ${spread((m) => m.paras.map((x) => x.text))} pages`)
  }
})

test('across sign pages: station lines share only their fact frame (a sentence on at most 2 of 12 pages, a 6-word run past the frame on at most 3)', () => {
  // Each line is the station sentence (a bare frame: body, date, house and area; the dates are
  // the same on all 12 pages, so its date and body words recur, like the fact lines) plus its
  // house's sentence (stationHouse, taken in turn by the year's stations of a type: at most 2
  // pages). Template-level check: 6-word shingles (digits masked) that reach past the frame
  // into the meaning may be on at most 3 of a system's 12 pages (v2: 12, the shared tails).
  const SH = 6, CAP = 3, FRAME_WORDS = 13
  for (const l of LOCALES) for (const system of ['western', 'vedic']) {
    const fmt = yearlyFmt(l, 2027)
    const n = new Map(), sh = new Map()
    let lines = 0
    for (const sy of allSignYears(2027).filter((x) => x.system === system)) {
      const plan = planSign(sy)
      const sv = signVars(TEXT[l], system, sy.slug, fmt)
      const page = new Set(), pageSh = new Set()
      for (const m of plan.months) for (const s of m.stations) {
        const line = stationLine(TEXT[l], system, s, sv, fmt)
        const parts = sentences(line)
        assert.equal(parts.length, 2, `${l} ${system} ${sy.slug} ${s.date}: "${line}"`)
        parts.forEach((x) => page.add(x))
        // The frame is bare: at most FRAME_WORDS words of its own besides the placeholders
        // (v2 and the first cut of this test carried a ~15-word meaning clause here).
        const tpl = s.more ? TEXT[l].stationMore[s.type] : TEXT[l].station[s.body][s.type][s.v]
        const own = tpl.replace(/\{\w+\}/g, ' ').split(/\s+/).filter((x) => /[\p{L}\p{N}]/u.test(x)).length
        assert.ok(own <= Math.ceil(FRAME_WORDS * LOCALE_SLACK[l][1]), `${l} ${s.body} ${s.type}: the station frame has ${own} words of its own: "${tpl}"`)
        const w = line.replace(/[0-9০-৯]+/g, '#').split(/\s+/), frame = parts[0].split(/\s+/).length
        for (let j = Math.max(0, frame - SH + 1); j + SH <= w.length; j++) pageSh.add(w.slice(j, j + SH).join(' '))
        lines++
      }
      for (const x of page) n.set(x, (n.get(x) || 0) + 1)
      for (const x of pageSh) sh.set(x, (sh.get(x) || 0) + 1)
    }
    assert.equal(lines, 132, `${l} ${system}: 11 station lines a page`)
    const worst = [...n.entries()].sort((a, b) => b[1] - a[1])[0]
    assert.ok(worst[1] <= 2, `${l} ${system}: "${worst[0]}" on ${worst[1]} pages`)
    const worstSh = [...sh.entries()].sort((a, b) => b[1] - a[1])[0]
    assert.ok(worstSh[1] <= CAP, `${l} ${system}: "${worstSh[0]}" on ${worstSh[1]} pages`)
  }
})

test('the Vedic hub sky list: backward moves say so, Rahu and Ketu are listed; Hindi lines are tense-free', () => {
  const v = composeSky(skyYear(2027, 'vedic'), en, yearlyFmt('en', 2027)).map((r) => r.text)
  assert.equal(v[0], 'All year: Rahu in Makara, Ketu in Karka')
  assert.ok(v.includes('25 Jan: Jupiter moves back into Karka (retrograde)'), v.join('\n'))
  assert.ok(v.includes('20 Oct: Saturn moves back into Meena (retrograde)'))
  const h = composeSky(skyYear(2027, 'vedic'), hi, yearlyFmt('hi', 2027)).map((r) => r.text)
  assert.equal(h[0], 'पूरे साल: राहु मकर में, केतु कर्क में')
  assert.ok(h.includes('25 जन: वक्री गुरु की कर्क राशि में वापसी'), h.join('\n'))
  // Static pages stay up all year: no future tense in the Hindi timeline, no ICU '॰' dates.
  const sy = signYear(2027, 'vedic', 'aries')
  const p = composeSign(sy, planSign(sy), hi, yearlyFmt('hi', 2027))
  const lines = [...h, ...p.keyDates.map((k) => k.text), ...p.months.flatMap((m) => m.facts)]
  for (const x of lines) assert.ok(!/होंगे|करेंगे|आएँगे|॰/.test(x), x)
  assert.equal(yearlyFmt('hi', 2027).date('2027-08-02'), '2 अगस्त')
})

test('labels: month labels never cut a Devanagari or Bengali letter; fact lines name the sign of the house', () => {
  for (const l of ['hi', 'bn']) for (let m = 0; m < 12; m++) assert.ok(!/[\u094d\u09cd]$/u.test(yearlyFmt(l, 2027).label(m)), `${l} ${m}`)
  const p = composeSign(signYear(2027, 'western', 'aries'), planSign(signYear(2027, 'western', 'aries')), en, yearlyFmt('en', 2027))
  assert.ok(p.months.every((m) => m.facts.every((f) => !/\{/.test(f))))
  assert.equal(yearlyFmt('bn', 2027).date('2027-12-24'), '২৪ ডিসে')
})
