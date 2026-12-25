// Do's and don'ts for a sun sign, for a day, a month and a year. Pure and light (no
// astronomy library: the Moon comes from lib/skyNow.js, the slower planets from the
// sky facts that lib/kit/sky.js computes on the server), so the same code runs on the
// sign pages (server) and in the horoscope view (browser, for the visitor's own date).
//
// Every period is seeded by sign + period only, never by language, so English, Hindi
// and Bengali show the same items. Houses are whole-sign houses counted from the sun
// sign; a planet's tone uses the classical GOOD_HOUSES table.
//
// Contradiction guard: don'ts are chosen first; a do may not share a tag with any
// don't of the same period, two dos may not carry opposite tags (OPPOSE), each house
// gives at most one item per month or year, and on the Moon's 8th-house day or an
// eclipse day no "start something" do is offered.
import { GOOD_HOUSES } from '@/lib/cosmic/data'
import { hashString, mulberry32 } from '@/lib/seed'
import { skyAt } from '@/lib/skyNow'
import { signKit, dayLuck, dayNumber, MOON_TAGS, OPPOSE } from './rules'

export const houseOf = (signIndex, fromSign) => ((signIndex - fromSign + 12) % 12) + 1
const good = (planet, house) => GOOD_HOUSES[planet].includes(house)

const permCache = new Map()
/** A fixed shuffle of 0..n-1 for a sign and pool (Fisher–Yates, seeded). */
export function rotation(slug, pool, n) {
  const k = `${slug}|${pool}|${n}`
  if (permCache.has(k)) return permCache.get(k)
  const rand = mulberry32(hashString(`${slug}|${pool}`))
  const a = Array.from({ length: n }, (_, i) => i)
  for (let i = n - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]] }
  permCache.set(k, a)
  return a
}

const fill = (text, vars, fmt) => text.replace(/\{(from|to|date)\}/g, (_, k) => (vars[k] ? fmt(vars[k]) : ''))
const withVars = (item, vars, fmt) => (item ? { ...item, text: fill(item.text, vars, fmt) } : null)

/** A period's two lists with the guard applied as items are added. */
function lists(banned = []) {
  const dos = [], donts = [], houses = new Set(), dontTags = new Set(), ban = new Set(banned)
  const ids = new Set()
  const opposite = (tag) => OPPOSE.flatMap((p) => (p[0] === tag ? [p[1]] : p[1] === tag ? [p[0]] : []))
  return {
    dos, donts,
    dont(item, house) {
      if (!item || ids.has(item.id) || (house && houses.has(house))) return false
      donts.push(item); ids.add(item.id); item.tags.forEach((t) => dontTags.add(t)); if (house) houses.add(house)
      return true
    },
    do(item, house) {
      if (!item || ids.has(item.id) || (house && houses.has(house))) return false
      if (item.tags.some((t) => dontTags.has(t) || ban.has(t))) return false
      if (item.tags.some((t) => opposite(t).some((o) => dos.some((d) => d.tags.includes(o))))) return false
      dos.push(item); ids.add(item.id); if (house) houses.add(house)
      return true
    },
  }
}

/** Checks a finished period (used by the tests): returns a list of problems, empty when clean. */
export function guard({ do: dos, dont: donts }) {
  const problems = []
  const dt = new Set(donts.flatMap((x) => x.tags))
  for (const d of dos) for (const t of d.tags) if (dt.has(t)) problems.push(`do ${d.id} shares ${t} with a don't`)
  for (const [a, b] of OPPOSE) if (dos.some((d) => d.tags.includes(a)) && dos.some((d) => d.tags.includes(b))) problems.push(`dos carry ${a} and ${b}`)
  const ids = [...dos, ...donts].map((x) => x.id)
  if (new Set(ids).size !== ids.length) problems.push('repeated item')
  return problems
}

const moonItem = (pools, kind, house, i) => ({ id: `moon.${kind}.${house}.${i}`, text: pools.moon[kind][house][i], tags: MOON_TAGS[house][kind][i] })
const noonUtc = (key) => { const [y, m, d] = key.split('-').map(Number); return Date.UTC(y, m - 1, d, 6, 30) }

/**
 * Today's do's (3) and don'ts (2–3) for a sign. `facts` is factsAround() output (may be
 * missing: then only the Moon and the pools are used). `fmt(key)` formats a date key.
 */
export function composeDay(slug, key, pools, facts, fmt = (k) => k) {
  const kit = signKit(slug)
  const d = dayNumber(key)
  const p = d % 2
  const moonHouse = houseOf(Math.floor(skyAt(noonUtc(key)).moon / 30) % 12, kit.index)
  const mf = facts?.months?.[key.slice(0, 7)]
  const eclipse = mf?.eclipses.find((e) => e.date === key) || null
  const mercury = mf?.retro.find((w) => w.body === 'Mercury' && w.from <= key && key <= w.to) || null
  const L = lists(moonHouse === 8 || eclipse ? ['start'] : [])

  // Don'ts: the sky first, then one rotating pool item.
  L.dont(moonItem(pools, 'dont', moonHouse, p))
  if (eclipse) L.dont(withVars(pools.sky.eclipseDont[d % 2], { date: eclipse.date }, fmt))
  if (mercury) L.dont(withVars(pools.sky.mercuryRetroDont[d % 3], mercury, fmt))
  if (L.donts.length < 3) {
    const slot = Math.floor(d / 2)
    const pool = p === 0 ? pools.element.dont[kit.element] : pools.generic.dont
    const perm = rotation(slug, p === 0 ? `e.x.${kit.element}` : 'g.x', pool.length)
    L.dont(pool[perm[slot % pool.length]])
  }

  // Dos: today's Moon, then one element item and one general item (each with backups).
  L.do(moonItem(pools, 'do', moonHouse, p)) || L.do(moonItem(pools, 'do', moonHouse, 1 - p))
  const E = pools.element.do[kit.element], eP = rotation(slug, `e.d.${kit.element}`, E.length)
  const G = pools.generic.do, gP = rotation(slug, 'g.d', G.length)
  // Backups sit half the generic pool away, so they are never shown within 14 days of their own day.
  const half = Math.floor(G.length / 2)
  const backups = [0, 1, 2].map((k) => G[gP[(d + half + k) % G.length]])
  L.do(E[eP[d % E.length]]) || backups.some((b) => L.do(b))
  L.do(G[gP[d % G.length]]) || backups.some((b) => L.do(b))
  for (let k = 0; L.dos.length < 3 && k < G.length; k++) L.do(G[gP[(d + half + 3 + k) % G.length]])

  return { key, moonHouse, eclipse, mercury, do: L.dos.slice(0, 3), dont: L.donts.slice(0, 3), luck: dayLuck(slug, key) }
}

const variant = (slug, period) => hashString(`${slug}|${period}`) % 3

/** This month's focus, do's (3), don'ts (2–3) and plain sky facts for a sign. */
export function composeMonth(slug, monthKey, pools, facts, fmt = (k) => k) {
  const kit = signKit(slug)
  const i = kit.index
  const v = variant(slug, monthKey)
  const mf = facts?.months?.[monthKey] || null
  const sunSign = mf ? mf.mid.Sun : Math.floor(skyAt(noonUtc(`${monthKey}-15`)).sun / 30) % 12
  const sunHouse = houseOf(sunSign, i)
  const H = (planet) => (mf ? houseOf(mf.mid[planet], i) : null)
  const L = lists()
  const area = pools.area
  const windows = (body) => (mf ? mf.retro.filter((w) => w.body === body) : [])
  const merc = windows('Mercury')[0], ven = windows('Venus')[0], mars = windows('Mars')[0]
  const ecl = mf?.eclipses[0] || null

  if (mf) {
    if (!good('Mars', H('Mars'))) L.dont(area.dont[H('Mars')][v], H('Mars'))
    if (!good('Saturn', H('Saturn'))) L.dont(area.dont[H('Saturn')][v], H('Saturn'))
    if (merc && L.donts.length < 3) L.dont(withVars(pools.sky.mercuryRetroDont[v], merc, fmt))
    if (ecl && L.donts.length < 3) L.dont(withVars(pools.sky.eclipseDont[v % 2], { date: ecl.date }, fmt))
    if (ven && L.donts.length < 3) L.dont(withVars(pools.sky.venusRetroDont[v % 2], ven, fmt))
    if (mars && L.donts.length < 3) L.dont(withVars(pools.sky.marsRetroDont[v % 2], mars, fmt))
  }
  for (let k = 0; L.donts.length < 2 && k < pools.month.genericDont.length; k++) L.dont(pools.month.genericDont[(v + k) % pools.month.genericDont.length])

  L.do(area.do[sunHouse][v], sunHouse)
  if (mf) {
    if (good('Venus', H('Venus'))) L.do(area.do[H('Venus')][v], H('Venus'))
    if (L.dos.length < 3 && good('Jupiter', H('Jupiter'))) L.do(area.do[H('Jupiter')][v], H('Jupiter'))
    if (L.dos.length < 3 && merc) L.do(withVars(pools.sky.mercuryRetroDo[v], merc, fmt))
    if (L.dos.length < 3 && ecl) L.do(withVars(pools.sky.eclipseDo[v % 2], { date: ecl.date }, fmt))
    if (L.dos.length < 3 && good('Mars', H('Mars'))) L.do(area.do[H('Mars')][v], H('Mars'))
  }
  for (let k = 0; L.dos.length < 3 && k < pools.month.genericDo.length; k++) L.do(pools.month.genericDo[(v + k) % pools.month.genericDo.length])

  const skyFacts = []
  if (mf) {
    for (const planet of ['Venus', 'Mars', 'Jupiter']) skyFacts.push({ type: 'house', planet, sign: mf.mid[planet], house: H(planet) })
    for (const e of mf.ingresses) skyFacts.push({ type: 'ingress', planet: e.name, sign: e.to, date: e.date })
    for (const w of mf.retro) skyFacts.push({ type: 'retro', planet: w.body, from: w.from, to: w.to })
    for (const e of mf.eclipses) skyFacts.push({ type: 'eclipse', etype: e.type, kind: e.kind, date: e.date, house: houseOf(e.sign, i) })
  }
  return { month: monthKey, sunHouse, focus: pools.month.focus[sunHouse], do: L.dos.slice(0, 3), dont: L.donts.slice(0, 3), facts: skyFacts, sky: !!mf }
}

const longest = (segs) => segs.reduce((a, s) => (!a || daysIn(s) > daysIn(a) ? s : a), null)
const daysIn = (s) => (Date.parse(s.to) - Date.parse(s.from)) / 864e5

/**
 * The year for a sign: lucky area (Jupiter), build-slowly area (Saturn), review windows,
 * eclipses, power and go-gently months, do's (3) and don'ts (3). `today` (a date key)
 * picks the next retrograde window and eclipse named in the don'ts.
 */
export function composeYear(slug, year, pools, facts, today = `${year}-01-01`, fmt = (k) => k) {
  const kit = signKit(slug)
  const i = kit.index
  const v = variant(slug, String(year))
  const yf = facts?.years?.[year] || null
  const L = lists()
  const Y = pools.year
  if (!yf) {
    for (let k = 0; k < 3; k++) { L.dont(Y.genericDont[(v + k) % Y.genericDont.length]) }
    for (let k = 0; L.dos.length < 3 && k < Y.genericDo.length; k++) L.do(Y.genericDo[(v + k) % Y.genericDo.length])
    return { year, today, ahead: today < `${year}-01-01`, sky: false, lucky: [], build: [], review: [], eclipses: [], powerMonths: [], carefulMonths: [], do: L.dos, dont: L.donts }
  }
  const seg = (planet, s) => ({ planet, sign: s.sign, house: houseOf(s.sign, i), from: s.from, to: s.to, text: Y[planet === 'Jupiter' ? 'jupiter' : 'saturn'][houseOf(s.sign, i)] })
  const lucky = yf.jupiter.map((s) => seg('Jupiter', s))
  const build = yf.saturn.map((s) => seg('Saturn', s))
  const review = yf.retro.filter((w) => ['Mercury', 'Venus', 'Mars'].includes(w.body)).map((w) => ({ planet: w.body, from: w.from, to: w.to }))
  const eclipses = yf.eclipses.map((e) => ({ ...e, house: houseOf(e.sign, i) }))

  const powerMonths = [], carefulMonths = []
  for (let m = 0; m < 12; m++) {
    const mk = `${year}-${String(m + 1).padStart(2, '0')}`
    const sunH = houseOf(yf.sunByMonth[m], i)
    const ecl = eclipses.filter((e) => e.date.startsWith(mk))
    const station = (body) => yf.stations.some((s) => s.body === body && s.date.startsWith(mk))
    const careful = ecl.some((e) => [1, 7, 8].includes(e.house)) || station('Mars') || sunH === 8 || sunH === 12
    if (careful) carefulMonths.push(m)
    else if ([1, 5, 9, 10, 11].includes(sunH) && !station('Mercury') && !ecl.length) powerMonths.push(m)
  }

  const jup = longest(yf.jupiter), sat = longest(yf.saturn)
  const jH = houseOf(jup.sign, i), sH = houseOf(sat.sign, i)
  if (!good('Saturn', sH)) L.dont(pools.area.dont[sH][v], sH)
  const nextMerc = yf.retro.find((w) => w.body === 'Mercury' && w.to >= today) || null
  if (nextMerc) L.dont(withVars(pools.sky.contractsInRetroDont[v % 2], nextMerc, fmt))
  const nextEcl = yf.eclipses.find((e) => e.date >= today) || null
  if (nextEcl && L.donts.length < 3) L.dont(withVars(pools.sky.eclipseDont[v % 2], { date: nextEcl.date }, fmt))
  for (let k = 0; L.donts.length < 3 && k < Y.genericDont.length; k++) L.dont(Y.genericDont[(v + k) % Y.genericDont.length])

  L.do(pools.area.do[jH][v], jH)
  if (good('Saturn', sH)) L.do(pools.area.do[sH][v], sH)
  for (let k = 0; L.dos.length < 3 && k < Y.genericDo.length; k++) L.do(Y.genericDo[(v + k) % Y.genericDo.length])

  return { year, today, ahead: today < `${year}-01-01`, sky: true, lucky, build, review, eclipses, powerMonths, carefulMonths, do: L.dos.slice(0, 3), dont: L.donts.slice(0, 3) }
}
