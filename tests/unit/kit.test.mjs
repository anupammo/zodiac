// Lucky kit, matches and period composers (lib/kit, lib/cosmic, content/kit, messages).
// Run: npm test   (node --import ./tests/alias.mjs --test tests/unit/)
import fs from 'node:fs'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'
import { signMatches } from '@/lib/kit/matches.js'
import { signKit, dayLuck, enemyColors, digitRoot, TAGS, MOON_TAGS, RAHU_KAAL_APPROX, STRONG_STONES } from '@/lib/kit/rules.js'
import { composeDay, composeMonth, composeYear, guard, houseOf } from '@/lib/kit/compose.js'
import { poolsFor } from '@/lib/kit/pools.js'
import { yearFacts, monthFacts, factsAround } from '@/lib/kit/sky.js'
import { harmony, SIGNS } from '@/lib/cosmic/data.js'
import { matchFor } from '@/lib/compat.js'
import { getSignBySlug } from '@/lib/zodiacData.js'
import { getDailyHoroscope } from '@/lib/dailyHoroscope.js'
import en from '@/content/kit/en.js'
import hi from '@/content/kit/hi.js'
import bn from '@/content/kit/bn.js'

const ROOT = new URL('../../', import.meta.url)
const fixture = (name) => JSON.parse(fs.readFileSync(new URL(`../fixtures/${name}`, import.meta.url), 'utf8'))
// Each check returns true (or nothing) when it passes, or a string describing what failed.
function check(name, fn) {
  test(name, () => {
    const r = fn()
    if (r !== true && r !== undefined) throw new Error(String(r))
  })
}
const msgs = Object.fromEntries(['en', 'hi', 'bn'].map((l) => [l, JSON.parse(fs.readFileSync(new URL(`messages/${l}.json`, ROOT), 'utf8'))]))
const expected = fixture('kit-expected.json')
const addDays = (key, n) => new Date(Date.parse(`${key}T00:00:00Z`) + n * 864e5).toISOString().slice(0, 10)
const START = '2026-12-01'

// 1. kit tables equal the designer's expected tables
check('1 signKit equals kit-expected.json', () => {
  const bad = []
  for (const [slug, e] of Object.entries(expected)) {
    const k = signKit(slug)
    if (JSON.stringify({ b: k.best, a: k.avoid, p: k.avoidPlanets, r: k.ruler, f: k.fallback }) !== JSON.stringify({ b: e.best, a: e.avoid, p: e.avoidPlanets, r: e.ruler, f: e.fallback })) bad.push(slug)
  }
  return bad.length ? bad.join() : true
})

// 2. invariants + keys resolve
check('2 best ∩ avoid = ∅ and every key resolves in cosmic.* (3 locales)', () => {
  const bad = []
  for (const slug of SIGNS) {
    const k = signKit(slug)
    if (k.avoid.stones.includes(k.best.stone) || k.avoid.stones.includes(k.best.alt)) bad.push(`${slug} stone`)
    if (k.avoid.metals.includes(k.best.metal)) bad.push(`${slug} metal`)
    if (k.avoid.colors.some((c) => k.best.colors.includes(c))) bad.push(`${slug} colour`)
    const roots = k.best.numbers.map(digitRoot)
    if (k.avoid.numbers.some((n) => roots.includes(digitRoot(n)))) bad.push(`${slug} number`)
    if (k.avoid.days.includes(k.best.day)) bad.push(`${slug} day`)
    if (k.avoid.dirs.includes(k.best.dir)) bad.push(`${slug} dir`)
    if (['hessonite', 'catsEye'].some((s) => k.avoid.stones.includes(s) || k.best.stone === s)) bad.push(`${slug} hessonite/catsEye shown`)
    for (const l of ['en', 'hi', 'bn']) {
      const c = msgs[l].cosmic
      for (const s of [k.best.stone, k.best.alt, ...k.avoid.stones]) if (!c.stones[s]) bad.push(`${l} stone ${s}`)
      for (const m of [k.best.metal, ...k.avoid.metals]) if (!c.metals[m]) bad.push(`${l} metal ${m}`)
      for (const x of [...k.best.colors, ...k.avoid.colors]) if (!c.colors[x]) bad.push(`${l} colour ${x}`)
      for (const d of [k.best.dir, ...k.avoid.dirs]) if (!c.dirs[d]) bad.push(`${l} dir ${d}`)
    }
  }
  return bad.length ? bad.join('; ') : true
})

// 3. best day equals the content's lucky day
check('3 best day equals content/signs luckyDay (C11)', () => {
  const content = JSON.parse(fs.readFileSync(new URL('content/signs/en.json', ROOT), 'utf8'))
  const WD = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
  const bad = SIGNS.filter((s) => WD[signKit(s).best.day] !== content[s].luckyDay)
  return bad.length ? bad.join() : true
})

// 4. matches
check('4 matches: best3 h=5, hard3 h<=2, % = matchFor, top4 starts with best3, zodiacData has no copies, = expected', () => {
  const bad = []
  for (const slug of SIGNS) {
    const m = signMatches(slug)
    for (const r of m.best) { if (harmony(slug, r.slug).score !== 5) bad.push(`${slug} best ${r.slug}`); if (r.score !== matchFor(slug, r.slug).score) bad.push('pct') }
    for (const r of m.hard) { if (harmony(slug, r.slug).score > 2) bad.push(`${slug} hard ${r.slug}`); if (r.score !== matchFor(slug, r.slug).score) bad.push('pct') }
    if (m.top4.join() !== m.best.map((r) => r.slug).concat(expected[slug].top4?.[3] ?? m.top4[3]).join()) bad.push(`${slug} top4`)
    if (m.best.map((r) => r.slug).join() !== expected[slug].best3.join() || m.hard.map((r) => r.slug).join() !== expected[slug].hard3.join()) bad.push(`${slug} expected`)
    if (Math.min(...m.best.map((r) => r.score)) <= Math.max(...m.hard.map((r) => r.score))) bad.push(`${slug} overlap`)
    if (getSignBySlug(slug).luckyNumbers || getSignBySlug(slug).compatibility) bad.push(`${slug} zodiacData still carries kit data`)
  }
  return bad.length ? bad.join('; ') : true
})

// 5. dayLuck over 400 days
check('5 dayLuck 400 days × 12: colour never avoid, number lucky, hour clear of Rahu Kaal, number changes', () => {
  const bad = []
  for (const slug of SIGNS) {
    const k = signKit(slug)
    let prev = null
    for (let i = 0; i < 400; i++) {
      const key = addDays(START, i)
      const l = dayLuck(slug, key)
      if (k.avoid.colors.includes(l.color)) bad.push(`${slug} ${key} colour`)
      if (enemyColors(k).has(l.color)) bad.push(`${slug} ${key} enemy-only colour ${l.color}`)
      if (k.avoid.colors.some((c) => !enemyColors(k).has(c))) bad.push(`${slug} listed avoid colour outside the enemy set`)
      if (!k.best.numbers.includes(l.number)) bad.push(`${slug} ${key} number`)
      if (!l.hour) bad.push(`${slug} ${key} no hour`)
      else {
        const toMin = (s) => { const [h, m] = s.split(':').map(Number); return h * 60 + m }
        const [rs, re] = RAHU_KAAL_APPROX[l.dow]
        if (toMin(l.hour.start) < re && toMin(l.hour.end) > rs) bad.push(`${slug} ${key} hour overlaps`)
      }
      if (prev && k.best.numbers.length > 1 && prev.number === l.number) bad.push(`${slug} ${key} same number`)
      prev = l
    }
  }
  return bad.length ? `${bad.length}: ${bad.slice(0, 5).join('; ')}` : true
})

// Facts for the whole run (server computes these; the composer only reads them).
const allFacts = { months: {}, years: {} }
for (let y = 2026; y <= 2031; y++) { const { _days, _ingresses, ...pub } = yearFacts(y); allFacts.years[y] = pub; for (let m = 1; m <= 12; m++) { const mk = `${y}-${String(m).padStart(2, '0')}`; allFacts.months[mk] = monthFacts(mk) } }
const P = { en: poolsFor('en'), hi: poolsFor('hi'), bn: poolsFor('bn') }

// 6. daily composer
check('6 composeDay 400 days × 12 × 3: 3 dos, 2–3 donts, guard, no start on Moon-8/eclipse, same ids across locales, no pool repeat within 14 days', () => {
  const bad = []
  let moon8 = 0
  for (const slug of SIGNS) {
    const seen = new Map()
    for (let i = 0; i < 400; i++) {
      const key = addDays(START, i)
      const days = ['en', 'hi', 'bn'].map((l) => composeDay(slug, key, P[l], allFacts))
      const [d] = days
      if (d.do.length !== 3) bad.push(`${slug} ${key} dos ${d.do.length}`)
      if (d.dont.length < 2 || d.dont.length > 3) bad.push(`${slug} ${key} donts ${d.dont.length}`)
      const g = guard(d); if (g.length) bad.push(`${slug} ${key} ${g.join(',')}`)
      if ((d.moonHouse === 8 || d.eclipse) && d.do.some((x) => x.tags.includes('start'))) bad.push(`${slug} ${key} start on caution day`)
      if (d.moonHouse === 8) moon8++
      const ids = (x) => [...x.do, ...x.dont].map((y) => y.id).join()
      if (days.some((x) => ids(x) !== ids(d))) bad.push(`${slug} ${key} ids differ by locale`)
      if (days.some((x) => [...x.do, ...x.dont].some((y) => !y.text || /\{(from|to|date)\}/.test(y.text)))) bad.push(`${slug} ${key} empty/unfilled text`)
      for (const x of [...d.do, ...d.dont]) {
        if (x.id.startsWith('moon.') || x.id.startsWith('sky.')) continue
        if (seen.has(x.id) && i - seen.get(x.id) < 14) bad.push(`${slug} ${x.id} repeats after ${i - seen.get(x.id)} days`)
        seen.set(x.id, i)
      }
    }
  }
  if (!moon8) bad.push('no Moon-8 day seen')
  return bad.length ? `${bad.length}: ${bad.slice(0, 6).join('; ')}` : true
})

check('6b daily output changes day to day', () => {
  const bad = []
  for (const slug of SIGNS) for (let i = 0; i < 400; i++) {
    const a = composeDay(slug, addDays(START, i), P.en, allFacts), b = composeDay(slug, addDays(START, i + 1), P.en, allFacts)
    const s = (x) => [...x.do, ...x.dont].map((y) => y.id).join()
    if (s(a) === s(b)) bad.push(`${slug} ${addDays(START, i)}`)
  }
  return bad.length ? bad.slice(0, 5).join() : true
})

// 7. month and year composers
check('7 composeMonth 36 months × 12 × 3 and composeYear 2026–2030: guard, house once, changes, power ∩ careful = ∅', () => {
  const bad = []
  for (const slug of SIGNS) {
    let prevM = null
    for (let n = 0; n < 36; n++) {
      const y = 2026 + Math.floor((11 + n) / 12), m = ((11 + n) % 12) + 1
      const mk = `${y}-${String(m).padStart(2, '0')}`
      const ms = ['en', 'hi', 'bn'].map((l) => composeMonth(slug, mk, P[l], allFacts))
      const mo = ms[0]
      if (mo.do.length !== 3 || mo.dont.length < 2 || mo.dont.length > 3) bad.push(`${slug} ${mk} sizes ${mo.do.length}/${mo.dont.length}`)
      const g = guard(mo); if (g.length) bad.push(`${slug} ${mk} ${g}`)
      const houses = [...mo.do, ...mo.dont].map((x) => x.id.match(/^area\.(?:do|dont)\.(\d+)\./)?.[1]).filter(Boolean)
      if (new Set(houses).size !== houses.length) bad.push(`${slug} ${mk} house twice`)
      const ids = (x) => [...x.do, ...x.dont].map((y) => y.id).join()
      if (ms.some((x) => ids(x) !== ids(mo))) bad.push(`${slug} ${mk} locale ids`)
      if (ms.some((x) => !x.focus || [...x.do, ...x.dont].some((y) => !y.text || /\{(from|to|date)\}/.test(y.text)))) bad.push(`${slug} ${mk} text`)
      if (prevM && prevM.focus === mo.focus && ids(prevM) === ids(mo)) bad.push(`${slug} ${mk} same as previous month`)
      if (prevM && prevM.focus === mo.focus) bad.push(`${slug} ${mk} focus unchanged`)
      prevM = mo
    }
    let prevY = null
    for (let y = 2026; y <= 2030; y++) {
      const ys = ['en', 'hi', 'bn'].map((l) => composeYear(slug, y, P[l], allFacts, `${y}-01-01`))
      const yr = ys[0]
      if (yr.do.length !== 3 || yr.dont.length !== 3) bad.push(`${slug} ${y} sizes ${yr.do.length}/${yr.dont.length}`)
      const g = guard(yr); if (g.length) bad.push(`${slug} ${y} ${g}`)
      if (yr.powerMonths.some((m) => yr.carefulMonths.includes(m))) bad.push(`${slug} ${y} power∩careful`)
      if (!yr.lucky.length || !yr.build.length || !yr.review.length) bad.push(`${slug} ${y} empty sections`)
      const houses = [...yr.do, ...yr.dont].map((x) => x.id.match(/^area\.(?:do|dont)\.(\d+)\./)?.[1]).filter(Boolean)
      if (new Set(houses).size !== houses.length) bad.push(`${slug} ${y} house twice`)
      const sig = (x) => JSON.stringify([x.lucky.map((s) => s.text), x.build.map((s) => s.text), x.review, x.eclipses, x.powerMonths, [...x.do, ...x.dont].map((z) => z.id)])
      if (prevY && sig(prevY) === sig(yr)) bad.push(`${slug} ${y} same as previous year`)
      prevY = yr
    }
  }
  return bad.length ? `${bad.length}: ${bad.slice(0, 6).join('; ')}` : true
})

// 8. pools
check('8 pools: same shape in en/hi/bn, no empty text, no text in both a do and a dont pool, tags valid, no purchase push', () => {
  const bad = []
  const walk = (a, b, path) => {
    if (Array.isArray(a)) {
      if (!Array.isArray(b) || a.length !== b.length) { bad.push(`${path} length`); return }
      a.forEach((x, i) => {
        const tx = Array.isArray(x) ? x[0] : x
        const tb = Array.isArray(b[i]) ? b[i][0] : b[i]; if (!tx || !tb || typeof tb !== 'string') bad.push(`${path}.${i} empty`)
        if (Array.isArray(x)) for (const t of x[1]) if (!TAGS.includes(t)) bad.push(`${path}.${i} tag ${t}`)
      })
      return
    }
    if (typeof a === 'string') { if (typeof b !== 'string' || !b) bad.push(`${path} empty`); return }
    const ka = Object.keys(a).join(), kb = Object.keys(b || {}).join()
    if (ka !== kb) { bad.push(`${path} keys`); return }
    for (const k of Object.keys(a)) walk(a[k], b[k], `${path}.${k}`)
  }
  walk(en, hi, 'hi'); walk(en, bn, 'bn'); walk(en, en, 'en')
  for (const [name, L] of [['en', P.en], ['hi', P.hi], ['bn', P.bn]]) {
    const dos = new Set(), donts = new Set()
    const collect = (o, path) => {
      if (Array.isArray(o)) { for (const x of o) { if (!x?.text) continue; (/(^|\.)(do|Do)(\.|$)|Do$/.test(path) ? dos : /(dont|Dont)/.test(path) ? donts : new Set()).add(x.text) } return }
      if (o && typeof o === 'object') for (const k of Object.keys(o)) collect(o[k], `${path}.${k}`)
    }
    collect({ generic: L.generic, element: L.element, area: L.area, month: { genericDo: L.month.genericDo, genericDont: L.month.genericDont }, year: { genericDo: L.year.genericDo, genericDont: L.year.genericDont }, sky: L.sky }, '')
    for (const t of dos) if (donts.has(t)) bad.push(`${name} in both: ${t}`)
    if (dos.size < 140 || donts.size < 100) bad.push(`${name} pool sizes ${dos.size}/${donts.size}`)
    const all = JSON.stringify(L)
    if (/\bbuy (a|the)? ?(stone|gem)|खरीद(ें|िए) रत्न|रत्न ख़रीदें|রত্ন কিনুন/i.test(all)) bad.push(`${name} purchase push`)
  }
  for (const l of ['en', 'hi', 'bn']) {
    const n = msgs[l].kit.gemNote, c = msgs[l].cosmic.stones
    for (const s of STRONG_STONES) { const name = c[s].split(' (')[0].replace(/\)$/, ''); if (!n.includes(name) && !n.includes(c[s].match(/\(([^)]+)\)/)?.[1] || '###')) bad.push(`${l} gemNote misses ${s}`) }
  }
  // Every MOON_TAGS cell exists for the 12×2 moonDo/moonDont items.
  for (let h = 1; h <= 12; h++) for (const kind of ['do', 'dont']) for (const i of [0, 1]) { if (!Array.isArray(MOON_TAGS[h][kind][i])) bad.push(`MOON_TAGS ${h} ${kind} ${i}`); for (const t of MOON_TAGS[h][kind][i] || []) if (!TAGS.includes(t)) bad.push(`MOON_TAGS tag ${t}`) }
  return bad.length ? bad.slice(0, 8).join('; ') : true
})

// 9. messages
check('9 messages: valid JSON, kit key sets identical (deep), sign.colorNames and sign.birthstone gone, all kit keys used exist', () => {
  const flat = (o, p = '') => Object.entries(o).flatMap(([k, v]) => (v && typeof v === 'object' ? flat(v, `${p}${k}.`) : [`${p}${k}`])).sort()
  const e = flat(msgs.en.kit).join(), h = flat(msgs.hi.kit).join(), b = flat(msgs.bn.kit).join()
  if (e !== h || e !== b) return 'kit keys differ'
  for (const l of ['en', 'hi', 'bn']) if (msgs[l].sign.colorNames || msgs[l].sign.birthstone) return `${l} old keys`
  // Every k('...') literal in the kit components exists.
  const files = ['components/kit/LuckyKit.js', 'components/kit/Matches.js', 'components/kit/DayLuck.js', 'components/kit/Periods.js', 'components/kit/MySignButton.js', 'components/kit/MySignHome.js', 'components/HoroscopeView.js', 'app/[locale]/signs/[slug]/page.js']
  const missing = []
  for (const f of files) {
    const src = fs.readFileSync(fileURLToPath(new URL(f, ROOT)), 'utf8')
    for (const [, key] of src.matchAll(/\bk\('([A-Za-z.]+)'/g)) for (const l of ['en', 'hi', 'bn']) if (key.split('.').reduce((o, p) => o?.[p], msgs[l].kit) === undefined) missing.push(`${l} kit.${key} (${f})`)
    for (const [, key] of src.matchAll(/\bc\('([A-Za-z.]+)'/g)) for (const l of ['en', 'hi', 'bn']) if (key.split('.').reduce((o, p) => o?.[p], msgs[l].cosmic) === undefined) missing.push(`${l} cosmic.${key}`)
  }
  for (const k of ['penumbral', 'partial', 'total', 'annular']) for (const l of ['en', 'hi', 'bn']) if (!msgs[l].kit.eclipseKind[k]) missing.push(k)
  for (let a = 0; a <= 6; a++) for (const l of ['en', 'hi', 'bn']) if (!msgs[l].kit.aspectName[a] || !msgs[l].cosmic.aspect[a]) missing.push(`aspect ${a}`)
  return missing.length ? missing.slice(0, 6).join('; ') : true
})

// 10. sky facts
check('10 sky: 2027 Mercury retro windows and eclipses, memoised', () => {
  const y = yearFacts(2027)
  const merc = y.retro.filter((w) => w.body === 'Mercury')
  const near = (a, b) => Math.abs(Date.parse(a) - Date.parse(b)) <= 864e5
  const want = [['2027-02-10', '2027-03-04'], ['2027-06-11', '2027-07-05'], ['2027-10-08', '2027-10-29']]
  for (const [f, t] of want) if (!merc.some((w) => near(w.from, f) && near(w.to, t))) return `missing window ${f}..${t}: ${JSON.stringify(merc)}`
  if (!y.eclipses.some((e) => e.date === '2027-02-06' && e.kind === 'annular')) return 'annular 2027-02-06'
  if (!y.eclipses.some((e) => near(e.date, '2027-08-02') && e.kind === 'total')) return 'total 2027-08-02'
  const t = performance.now(); yearFacts(2027); monthFacts('2027-02'); if (performance.now() - t > 5) return 'not memoised'
  // A retro window that crosses New Year has the same dates in both years.
  const j26 = yearFacts(2026).retro.find((w) => w.body === 'Jupiter' && w.to > '2026-12-31'), j27 = y.retro.find((w) => w.body === 'Jupiter' && w.from < '2027-01-01')
  if (!j26 || !j27 || j26.from !== j27.from || j26.to !== j27.to) return `year-crossing window ${JSON.stringify([j26, j27])}`
  const size = JSON.stringify(factsAround('2026-12-25')).length
  if (size > 8000) return `factsAround too big: ${size}`
  return true
})

// Daily horoscope: lucky values come from the kit; the readings did not change.
check('11 getDailyHoroscope lucky values = dayLuck/kit; text unchanged vs main', () => {
  const bad = []
  for (const slug of SIGNS) {
    const h = getDailyHoroscope(slug, new Date('2026-12-25T12:00:00'), 'en')
    const l = dayLuck(slug, h.date)
    if (h.daily.luckyColorKey !== l.color || h.daily.luckyNumber !== l.number || h.daily.luckyStoneKey !== signKit(slug).best.alt) bad.push(slug)
  }
  const golden = fixture('golden-horoscope.json')
  for (const [k, v] of Object.entries(golden)) {
    const [slug, date, locale] = k.split('|')
    const h = getDailyHoroscope(slug, new Date(`${date}T12:00:00`), locale)
    const now = JSON.stringify([h.daily.general, h.daily.love, h.daily.career, h.daily.health, h.daily.mood, h.weekly, h.monthly])
    if (now !== v) bad.push(`text changed ${k}`)
  }
  return bad.length ? bad.slice(0, 4).join('; ') : true
})
