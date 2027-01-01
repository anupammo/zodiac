// The yearly forecast's composition layer (docs/YEARLY_2027.md "Composition"): facts
// (lib/yearly/facts.js signYear) + one language's texts (content/yearly/<locale>.js) →
// the page model the routes render. Pure and deterministic, no astronomy here.
//
// Two steps, so every language tells the same story:
//   planSign(sy)                 language-neutral: which pool item every slot uses (pool,
//                                key, variant) and which facts are listed. Seeded by
//                                year + system + sign (+ month) only, never by language.
//   composeSign(sy, plan, text, fmt)  fills the plan with one language's words.
// Also composeCard (the hub's summary card) and composeSky (the hub's sign-free sky list).
import { GOOD_HOUSES } from '@/lib/cosmic/data'
import { hashString } from '@/lib/seed'
import { SIGN_SLUGS } from '@/lib/signSlugs'

const good = (body, house) => GOOD_HOUSES[body].includes(house)
const seed = (...parts) => hashString(parts.join('|'))
const opposite = (h) => ((h + 5) % 12) + 1
const MIDS = [0, 3, 6, 9] // months where a slow body that did nothing new still gets its paragraph
// Texts per body of the 'back' pool (a body moving backward: a retrograde re-entry, or
// Mars retrograde mid-month), and variants per house of month.lean / month.gentle.
export const BACK_N = { Mars: 3, Jupiter: 2, Saturn: 2 }
export const LEAN_N = 3
// Variants per house of stationHouse.<h>.<type>: the year's stations of a type take them in
// turn (the j-th uses j mod 3), so with up to six stations of a type a year (2027: five
// retrograde, six direct) a house sentence is on at most two of a system's twelve pages.
export const STATION_HOUSE_N = 3

/**
 * Language-neutral plan of a sign-year page. Per month:
 *   title / intro: [house, variant] of month.title / month.intro (the Sun's house)
 *   paras: up to two { pool: 'planet' | 'nodes', body, house, v, why } (see "Paragraph picks")
 *   stations: { ..., v, hv } (hv: the stationHouse variant); eclipses: { ... } lines;
 *   lean / gentle: [house, variant]; facts: fact rows
 */
export function planSign(sy) {
  // Variants rotate by the sign's index (plus a sign-free offset per key), so across the
  // twelve sign pages of a system each variant of a house text is used about equally
  // often (3 variants: 4 pages each) instead of wherever a hash happens to land.
  const shared = `${sy.year}|${sy.system}`
  const base = `${shared}|${sy.slug}`
  const i = sy.index
  const uses = new Map() // `${pool}.${body}.${house}` → times used on this page
  const lastMentioned = {} // body → last month it had a paragraph
  const stationN = { retro: 0, direct: 0 } // stations of a type so far this year (sign-free)
  const variant = (key, n) => {
    const k = uses.get(key) || 0
    uses.set(key, k + 1)
    return (seed(shared, key) + i + k) % n
  }
  const slow = sy.system === 'vedic' ? ['Jupiter', 'Saturn', 'Rahu'] : ['Jupiter', 'Saturn']
  const months = [] // filled in order, so a month can see the one before it
  for (const m of sy.months) {
    const h = m.sun.house
    const title = [h, (seed(shared, 'title', h) + i) % 2]
    const intro = [h, (seed(shared, 'intro', h) + i) % 3]
    const mid = `${m.key}-15`
    const retroMid = (b) => m.retro.some((w) => w.body === b && w.from <= mid && w.to >= mid)

    // Paragraph picks: score each candidate, take the best two different bodies.
    const cands = []
    const add = (body, house, score, why) => cands.push({ body, house, score, why })
    for (const e of m.ingresses) {
      // A retrograde move back into a sign gets the 'back' texts (a return, not a fresh start).
      if (slow.includes(e.body)) add(e.body, e.house, 10, e.retro ? 'back' : 'ingress')
      else if (e.body === 'Mars') add('Mars', e.house, 7, e.retro ? 'back' : 'ingress')
    }
    for (const b of slow) {
      const quiet = lastMentioned[b] === undefined || m.month - lastMentioned[b] >= 3
      if (quiet && (MIDS.includes(m.month) || lastMentioned[b] === undefined)) add(b, m.stay[b].end, 6, 'background')
    }
    for (const s of m.stations) if (['Jupiter', 'Saturn'].includes(s.body)) add(s.body, s.house, 8, 'station')
    add('Venus', m.stay.Venus.main, 4 + (good('Venus', m.stay.Venus.main) ? 0.5 : 0), 'stay')
    add('Mercury', m.stay.Mercury.main, 3.5 + (m.retro.some((w) => w.body === 'Mercury') ? 1 : 0), 'stay')
    // Mars retrograde mid-month: its forward texts ("adding fire …") would contradict the page.
    add('Mars', m.stay.Mars.main, 3 + (m.retro.some((w) => w.body === 'Mars') ? 1.5 : 0), retroMid('Mars') ? 'back' : 'stay')
    const prev = months.length ? months[months.length - 1].paras.map((p) => `${p.body}.${p.house}`) : []
    for (const c of cands) {
      if (prev.includes(`${c.body}.${c.house}`)) c.score -= 5
      // 'back' texts: BACK_N per body on a page; after that the body's usual text.
      if (c.why === 'back' && (uses.get(`back.${c.body}`) || 0) >= BACK_N[c.body]) c.why = 'stay'
      // Each body-in-house text has two variants: never a third use on one page.
      if (c.why !== 'back' && (uses.get(`${c.body === 'Rahu' ? 'nodes' : 'planet'}.${c.body}.${c.house}`) || 0) >= 2) c.score = -Infinity
      c.score += (seed(base, m.key, c.body) % 100) / 1000 // a stable tie-break
    }
    cands.sort((a, b) => b.score - a.score)
    const paras = []
    for (const c of cands) {
      if (paras.length === 2) break
      if (c.score === -Infinity || paras.some((p) => p.body === c.body)) continue
      if (c.why === 'back') {
        paras.push({ pool: 'back', body: c.body, house: c.house, why: c.why, v: variant(`back.${c.body}`, BACK_N[c.body]) })
      } else {
        const pool = c.body === 'Rahu' ? 'nodes' : 'planet'
        paras.push({ pool, body: c.body, house: c.house, why: c.why, v: variant(`${pool}.${c.body}.${c.house}`, 2) })
      }
      lastMentioned[c.body] = m.month
    }

    // A station has two texts per type and a third, shared one (stationMore) for a body
    // that stations a third time (Mercury); an eclipse has one text per house and
    // eclipseMore for a second eclipse of that type in a house (Vedic Makara in July and
    // August). Past those the event is left out of the story: its fact line is in the
    // month's "In the sky" list already, so no sentence repeats on the page.
    // Each station line goes on with a sentence on its house (stationHouse, see STATION_HOUSE_N).
    const stations = m.stations.flatMap((s) => {
      const j = stationN[s.type]++
      let hv = j % STATION_HOUSE_N // the next free variant if this page has used it already
      for (let k = 0; k < STATION_HOUSE_N && uses.has(`stationHouse.${s.house}.${s.type}.${hv}`); k++) hv = (hv + 1) % STATION_HOUSE_N
      const k = `station.${s.body}.${s.type}`
      const n = uses.get(k) || 0
      let line
      if (n < 2) line = { ...s, v: variant(k, 2), hv }
      else {
        uses.set(k, n + 1)
        if ((uses.get(`stationMore.${s.type}`) || 0) >= 1) return []
        line = { ...s, more: true, v: variant(`stationMore.${s.type}`, 1), hv }
      }
      uses.set(`stationHouse.${s.house}.${s.type}.${hv}`, 1)
      return [line]
    })
    const eclipses = m.eclipses.flatMap((e) => {
      const k = `eclipse.${e.type}.${e.house}`
      const n = uses.get(k) || 0
      uses.set(k, n + 1)
      if (n < 1) return [{ ...e }]
      const km = `eclipseMore.${e.type}`
      if ((uses.get(km) || 0) >= 1) return []
      uses.set(km, 1)
      return [{ ...e, more: true }]
    })
    // Lean into the Sun's house; go gently with the month's hardest house: Mars, then Saturn,
    // then (Vedic) Rahu where they sit outside their supportive houses, then a retrograde
    // body's house, then the 12th / 8th. Never the Sun's house, and never a gentle text
    // twice on a page (each house has LEAN_N variants: a house used that often gives way to the next).
    const hardBodies = ['Mars', 'Saturn', ...(sy.system === 'vedic' ? ['Rahu'] : [])]
    const gentleCands = [
      ...hardBodies.filter((b) => !good(b, m.stay[b].main)).map((b) => m.stay[b].main),
      ...m.retro.map((w) => w.house),
      12, 8,
      ...Array.from({ length: 12 }, (_, k) => ((h + 5 + k) % 12) + 1),
    ]
    const gentleHouse = gentleCands.find((x) => x !== h && (uses.get(`gentle.${x}`) || 0) < LEAN_N)
    const lean = [h, variant(`lean.${h}`, LEAN_N)]
    const gentle = [gentleHouse, variant(`gentle.${gentleHouse}`, LEAN_N)]

    // "In the sky": where the slow bodies are, then every change this month, in date order.
    const facts = [
      ...slow.map((b) => ({ type: 'inHouse', body: b, house: m.stay[b].start, sign: null })),
      ...[
        ...(m.sun.ingress ? [{ type: 'sunShift', date: m.sun.ingress.date, house: m.sun.ingress.house }] : []),
        ...m.ingresses.filter((e) => e.body !== 'Sun' && e.body !== 'Ketu').map((e) => ({ type: e.body === 'Rahu' ? 'nodesIngress' : e.retro ? 'ingressBack' : 'ingress', body: e.body, date: e.date, house: e.house, sign: e.sign })),
        ...m.stations.map((s) => ({ type: s.type, body: s.body, date: s.date, house: s.house, sign: s.sign })),
        ...m.eclipses.map((e) => ({ type: e.type === 'solar' ? 'eclipseSolar' : 'eclipseLunar', kind: e.kind, date: e.date, house: e.house, sign: e.sign })),
      ].sort((a, b) => (a.date < b.date ? -1 : 1)),
    ]
    months.push({ month: m.month, key: m.key, tone: m.tone, energy: m.energy, title, intro, paras, stations, eclipses, lean, gentle, facts })
  }
  return { year: sy.year, system: sy.system, slug: sy.slug, months }
}

// ── Filling ──────────────────────────────────────────────────────────────────

/** {name} placeholders → vars; unknown ones stay visible ({name}) so a slip is seen, never silent. */
export const fill = (s, vars) => String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (vars[k] ?? m))

// ICU's bn-IN short months end in a visarga ("ডিসেঃ", "নভেঃ") or are clipped ("এপ্রি",
// "আগ"), which reads oddly in running text: Bengali dates use these short forms instead
// (Bengali digits still come from Intl).
// Month labels of the energy strip and the month chip bar (a few letters; slicing a
// Devanagari or Bengali name by code units would cut a conjunct in half).
const MONTH_LABEL = {
  hi: ['जन', 'फ़र', 'मार्च', 'अप्रै', 'मई', 'जून', 'जुला', 'अग', 'सित', 'अक्टू', 'नव', 'दिस'],
  bn: ['জানু', 'ফেব', 'মার্চ', 'এপ্রি', 'মে', 'জুন', 'জুলা', 'আগ', 'সেপ', 'অক্টো', 'নভে', 'ডিসে'],
}
const BN_SHORT = ['জানু', 'ফেব্রু', 'মার্চ', 'এপ্রিল', 'মে', 'জুন', 'জুলাই', 'আগস্ট', 'সেপ্টে', 'অক্টো', 'নভে', 'ডিসে']
// Hindi: ICU's short months end in '॰' ("2 अग॰"), odd in running text: fixed short forms too.
const HI_SHORT = ['जन', 'फ़र', 'मार्च', 'अप्रैल', 'मई', 'जून', 'जुलाई', 'अगस्त', 'सित', 'अक्टू', 'नव', 'दिस']
const SHORT = { bn: BN_SHORT, hi: HI_SHORT }

/** Formatting helpers for a locale (Intl only; pass `listAnd` from the content's ui). */
export function yearlyFmt(locale, year) {
  const il = { en: 'en-IN', hi: 'hi-IN', bn: 'bn-IN' }[locale] || 'en-IN'
  const num = new Intl.NumberFormat(il, { useGrouping: false })
  const day = new Intl.DateTimeFormat(il, { day: 'numeric', month: 'short', timeZone: 'UTC' })
  const mon = new Intl.DateTimeFormat(il, { month: 'long', timeZone: 'UTC' })
  return {
    num: (n) => num.format(n),
    year: num.format(year),
    date: (key) => (SHORT[locale] ? `${num.format(Number(key.slice(8, 10)))} ${SHORT[locale][Number(key.slice(5, 7)) - 1]}` : day.format(new Date(`${key}T12:00:00Z`))),
    month: (m) => mon.format(new Date(Date.UTC(year, m, 15))),
    label: (m) => (MONTH_LABEL[locale] ? MONTH_LABEL[locale][m] : mon.format(new Date(Date.UTC(year, m, 15))).slice(0, 3)),
    list: (items, and) => (items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} ${and} ${items[items.length - 1]}`),
  }
}

// A text or a visible marker while a writer has not filled it (READY = false).
const pick = (t, path) => {
  const v = path.split('.').reduce((o, k) => (o == null ? o : o[k]), t)
  return typeof v === 'string' && v.trim() ? v : `⟨${path}⟩`
}

export function signVars(t, system, slug, fmt) {
  const other = system === 'vedic' ? 'western' : 'vedic'
  const n = t.names.sign[system][slug]
  return { sign: n.n || slug, sign_g: n.g || n.n || slug, sign_l: n.l || n.n || slug, alias: t.names.sign[other][slug].n || slug, year: fmt.year }
}
const bodyVars = (t, system, body) => ({ planet: t.names.planet[system][body].n || body, planet_g: t.names.planet[system][body].g || body })
const houseVars = (t, house) => ({ house: t.names.house[house].n || String(house), house_o: t.names.house[house].o || String(house), area: t.names.area[house] || '' })
/** A station's event line: the station (or stationMore) sentence, then its house's sentence. */
export function stationLine(t, system, s, sv, fmt) {
  const lead = fill(pick(t, s.more ? `stationMore.${s.type}` : `station.${s.body}.${s.type}.${s.v}`), { ...sv, ...bodyVars(t, system, s.body), ...houseVars(t, s.house), date: fmt.date(s.date) })
  return `${lead} ${pick(t, `stationHouse.${s.house}.${s.type}.${s.hv}`)}`
}
const signForm = (t, system, i) => { const n = t.names.sign[system][SIGN_SLUGS[i]]; return { sign: n.n, sign_g: n.g, sign_l: n.l } }

// `from` is the page's sign index: a fact without its own sign (a body's house on the 1st,
// the Sun's shift) gets the sign of that house (whole-sign houses), so {sign} / {sign_l}
// are always filled.
function factLine(t, system, f, fmt, from) {
  const sign = f.sign != null ? f.sign : f.house && from != null ? (from + f.house - 1) % 12 : null
  const v = {
    ...(f.body ? bodyVars(t, system, f.body) : {}),
    ...(f.house ? houseVars(t, f.house) : {}),
    ...(sign != null ? signForm(t, system, sign) : {}),
    ...(f.date ? { date: fmt.date(f.date) } : {}),
    ...(f.kind ? { kind: t.ui.eclipseKind[f.kind] || f.kind } : {}),
  }
  return fill(pick(t, `fact.${f.type}`), v)
}

/** The twelve months' shared numbers: energy strip, best and pace months, formatted. */
function yearNumbers(sy, t, fmt) {
  const and = t.ui.listAnd || '&'
  return {
    bestText: fmt.list(sy.best.slice().sort((a, b) => a - b).map(fmt.month), and),
    paceText: fmt.list(sy.pace.slice().sort((a, b) => a - b).map(fmt.month), and),
  }
}

/** The hub card / calculator result for one sign-year (small: it is sent to the browser). */
export function composeCard(sy, t, fmt) {
  const a = sy.system === 'vedic' ? 'vedic' : 'western'
  const s = t.signs[sy.slug][a]
  return {
    slug: sy.slug, system: sy.system, name: signVars(t, sy.system, sy.slug, fmt).sign,
    headline: pick(t, `signs.${sy.slug}.${a}.headline`), summary: [0, 1, 2].map((i) => pick(t, `signs.${sy.slug}.${a}.summary.${i}`)),
    best: sy.best.slice().sort((x, y) => x - y), pace: sy.pace.slice().sort((x, y) => x - y),
    energy: sy.energy, ...yearNumbers(sy, t, fmt),
    _filled: !!(s && s.headline),
  }
}

/** The full sign page model (server only: rendered as static HTML). */
export function composeSign(sy, plan, t, fmt) {
  const sys = sy.system
  const sv = signVars(t, sys, sy.slug, fmt)
  const nums = yearNumbers(sy, t, fmt)
  const yh = sy.yearHouses
  const yv = {
    ...sv, best: nums.bestText, pace: nums.paceText,
    jupiter_o: houseVars(t, yh.Jupiter).house_o, jupiter_area: houseVars(t, yh.Jupiter).area,
    saturn_o: houseVars(t, yh.Saturn).house_o, saturn_area: houseVars(t, yh.Saturn).area,
    ...(yh.Rahu ? { rahu_o: houseVars(t, yh.Rahu).house_o, rahu_area: houseVars(t, yh.Rahu).area, ketu_o: houseVars(t, opposite(yh.Rahu)).house_o, ketu_area: houseVars(t, opposite(yh.Rahu)).area } : {}),
    mercury: fmt.list(sy.keyDates.filter((k) => k.kind === 'station' && k.body === 'Mercury' && k.type === 'retro').map((k) => {
      const w = sy.months.flatMap((m) => m.retro).find((r) => r.body === 'Mercury' && r.from === k.date)
      return w ? `${fmt.date(w.from)} – ${fmt.date(w.to)}` : fmt.date(k.date)
    }), t.ui.listAnd || '&'),
    count: fmt.num(sy.keyDates.filter((k) => k.kind === 'eclipse').length),
    system: t.names.system[sys],
  }
  const a = sys
  const months = plan.months.map((p) => {
    const title = pick(t, `month.title.${p.title[0]}.${p.title[1]}`)
    return {
      id: `m${String(p.month + 1).padStart(2, '0')}`, month: p.month, key: p.key, tone: p.tone, energy: p.energy,
      name: fmt.month(p.month), label: fmt.label(p.month), title,
      heading: fill(pick(t, 'ui.monthHeading'), { month: fmt.month(p.month), title, year: fmt.year }),
      intro: fill(pick(t, `month.intro.${p.intro[0]}.${p.intro[1]}`), sv),
      paras: p.paras.map((x) => ({
        body: x.body, house: x.house, why: x.why,
        text: fill(pick(t, x.pool === 'nodes' ? `nodes.${x.house}.${x.v}` : x.pool === 'back' ? `back.${x.body}.${x.v}` : `planet.${x.body}.${x.house}.${x.v}`),
          { ...sv, ...(x.pool === 'nodes' ? {} : bodyVars(t, sys, x.body)), ...(x.pool === 'back' ? houseVars(t, x.house) : {}) }),
      })),
      events: [
        ...p.stations.map((s) => [s.date, stationLine(t, sys, s, sv, fmt)]),
        ...p.eclipses.map((e) => [e.date, fill(pick(t, e.more ? `eclipseMore.${e.type}` : `eclipse.${e.type}.${e.house}`), { ...sv, ...houseVars(t, e.house), date: fmt.date(e.date), kind: t.ui.eclipseKind[e.kind] || e.kind })]),
      ].sort((x, y) => (x[0] < y[0] ? -1 : x[0] > y[0] ? 1 : 0)).map((x) => x[1]), // in date order
      lean: pick(t, `month.lean.${p.lean[0]}.${p.lean[1]}`),
      gentle: pick(t, `month.gentle.${p.gentle[0]}.${p.gentle[1]}`),
      facts: p.facts.map((f) => factLine(t, sys, f, fmt, sy.index)),
    }
  })
  const keyDates = sy.keyDates.map((k) => {
    const f = k.kind === 'eclipse' ? { type: k.type === 'solar' ? 'eclipseSolar' : 'eclipseLunar', kind: k.eclipseKind, date: k.date, house: k.house, sign: k.sign }
      : k.kind === 'station' ? { type: k.type, body: k.body, date: k.date, house: k.house, sign: k.sign }
        : { type: k.body === 'Rahu' ? 'nodesIngress' : k.body === 'Sun' ? 'sunShift' : k.retro ? 'ingressBack' : 'ingress', body: k.body === 'Sun' ? null : k.body, date: k.date, house: k.house, sign: k.to }
    return { date: k.date, month: Number(k.date.slice(5, 7)) - 1, text: factLine(t, sys, f, fmt, sy.index), sky: k.sky }
  })
  const glance = Object.entries(sy.glance).filter(([b]) => b !== 'Ketu').flatMap(([body, segs]) => segs.map((s) => ({
    body, house: s.house, from: s.from, to: s.to,
    text: fill(pick(t, 'fact.inHouse'), { ...bodyVars(t, sys, body), ...houseVars(t, s.house), ...signForm(t, sys, s.sign) }),
    range: `${fmt.date(s.from)} – ${fmt.date(s.to)}`,
  })))
  return {
    slug: sy.slug, system: sys, year: sy.year, name: sv.sign, alias: sv.alias,
    title: fill(pick(t, `meta.signTitle.${a}`), sv),
    description: pick(t, `signs.${sy.slug}.${a}.meta`),
    h1: fill(pick(t, `ui.signH1.${a}`), sv),
    headline: pick(t, `signs.${sy.slug}.${a}.headline`),
    summary: [0, 1, 2].map((i) => pick(t, `signs.${sy.slug}.${a}.summary.${i}`)),
    themes: { love: pick(t, `signs.${sy.slug}.${a}.love`), work: pick(t, `signs.${sy.slug}.${a}.work`), wellbeing: pick(t, `signs.${sy.slug}.${a}.wellbeing`) },
    best: sy.best.slice().sort((x, y) => x - y), pace: sy.pace.slice().sort((x, y) => x - y), energy: sy.energy, ...nums,
    glance, months, keyDates,
    faq: (t.faq?.[a] || []).map(([q, ans], i) => [fill(q || `⟨faq.${a}.${i}.q⟩`, yv), fill(ans || `⟨faq.${a}.${i}.a⟩`, yv)]),
    shareText: fill(pick(t, `meta.shareText.${a}`), sv),
  }
}

/** The hub's sign-free list of the year's big sky events (skyYear output). */
export function composeSky(sky, t, fmt) {
  const sys = sky.system
  // Vedic: Rahu and Ketu change sign about every 18 months; in a year without that move,
  // one "all year" row says where they are (first in the list).
  const rahu = !sky.ingresses.some((e) => e.body === 'Rahu') && sky.segments.Rahu?.[0]
  const rows = [
    ...(rahu ? [{ date: `${sky.year}-01-01`, text: fill(pick(t, 'fact.skyNodes'), { ...signForm(t, sys, rahu.sign), ketu: signForm(t, sys, (rahu.sign + 6) % 12).sign, ketu_l: signForm(t, sys, (rahu.sign + 6) % 12).sign_l }) }] : []),
    ...sky.ingresses.filter((e) => ['Jupiter', 'Saturn', 'Rahu'].includes(e.body)).map((e) => ({ date: e.date, text: fill(pick(t, e.retro ? 'fact.skyIngressBack' : 'fact.skyIngress'), { ...bodyVars(t, sys, e.body), ...signForm(t, sys, e.to), date: fmt.date(e.date) }) })),
    ...sky.stations.map((s) => ({ date: s.date, text: fill(pick(t, `fact.skyStation.${s.type}`), { ...bodyVars(t, sys, s.body), ...signForm(t, sys, s.sign), date: fmt.date(s.date) }) })),
    ...sky.eclipses.map((e) => ({ date: e.date, text: fill(pick(t, `fact.skyEclipse.${e.type}`), { ...signForm(t, sys, e.sign), date: fmt.date(e.date), kind: t.ui.eclipseKind[e.kind] || e.kind }) })),
  ]
  return rows.sort((a, b) => (a.date < b.date ? -1 : 1))
}
