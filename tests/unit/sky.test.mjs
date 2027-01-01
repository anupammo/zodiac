// Sky explainers (/sky/<slug>): every published fact must match the sky as computed by
// astronomy-engine, and every language must carry the same structure.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { EXPLAINERS, SKY_SLUGS, currentExplainers, istDate } from '@/lib/sky/explainers.js'
import * as A from 'astronomy-engine'
import { mercuryRetro, lunarEclipse, makarSankranti, ist } from '@/lib/sky/compute.js'
import { eclipses, panchang, festivalsOn, alertsOn } from '@/lib/astro/index.js'
import { cityById } from '@/lib/astro/places.js'
import { yearFacts } from '@/lib/kit/sky.js'
import en from '@/content/sky/en.js'
import hi from '@/content/sky/hi.js'
import bn from '@/content/sky/bn.js'

const MIN = 60000
// Stations are slow turns (the planet is all but still for hours), so allow two minutes.
const near = (published, computed, minutes, what) => {
  const diff = Math.abs(istDate(published) - computed) / MIN
  assert.ok(diff <= minutes, `${what}: published ${published}, computed ${ist(computed)} IST`)
}
const day = (d) => ist(d).slice(0, 10)

test('Mercury retrograde, February 2027: published stations, signs and shadow match the sky', () => {
  const f = EXPLAINERS['mercury-retrograde-february-2027'].facts
  const m = mercuryRetro(new Date('2027-01-15T00:00:00Z'))
  near(f.retro, m.retro, 2, 'station retrograde')
  near(f.direct, m.direct, 2, 'station direct')
  assert.equal(f.shadowFrom, day(m.shadowFrom))
  assert.equal(f.shadowTo, day(m.shadowTo))
  for (const z of ['tropical', 'sidereal']) {
    assert.equal(f[z].retroSign, m[z].retroSign, `${z} retro sign`)
    assert.equal(f[z].directSign, m[z].directSign, `${z} direct sign`)
    assert.equal(f[z].backInto, day(m[z].backInto), `${z} sign change`)
  }
  assert.equal(f.tropical.retroDeg, Math.floor(m.tropical.retroDeg))
  assert.equal(f.tropical.directDeg, Math.floor(m.tropical.directDeg))
  // The sign kit's window (lib/kit/sky.js) is the one the article quotes as whole days.
  const w = yearFacts(2027).retro.find((r) => r.body === 'Mercury' && r.from.startsWith('2027-02'))
  assert.deepEqual({ from: w.from, to: w.to }, f.window)
})

test('Makar Sankranti, January 2027: the moment, the festival day and the tropical sign match the sky and the app', async () => {
  const f = EXPLAINERS['makar-sankranti-january-2027'].facts
  const s = makarSankranti(2027)
  // The published moment follows the printed panchangs' Lahiri (Swiss Ephemeris: 2027-01-14
  // 21:10:25 IST; Drik Panchang 21:14). lib/astro's mean ayanamsa runs about ten minutes early,
  // so the app's own value is only checked to 15 minutes.
  near(f.ingress, new Date('2027-01-14T21:10:25+05:30'), 5, 'Sun enters sidereal Makara (Swiss Ephemeris Lahiri)')
  near(f.ingress, s.ingress, 15, 'Sun enters sidereal Makara (lib/astro)')
  assert.equal(s.tropicalSign, f.tropical.sign)
  assert.equal(Math.floor(s.tropicalDeg), f.tropical.deg)
  // December solstice: the Sun enters tropical Capricorn (astronomy-engine's own seasons agree).
  assert.equal(day(s.solstice), f.solstice)
  assert.equal(day(A.Seasons(2026).dec_solstice.date), f.solstice)
  assert.ok(yearFacts(2026)._ingresses.some((e) => e.name === 'Sun' && e.to === 9 && e.date === f.solstice))
  // The app's own festival alert (lib/astro festivalsOn, the daily sky push) keeps it on the same day,
  // and the push uses its Makar template for it.
  const at = (key) => Date.parse(`${key}T12:00:00+05:30`)
  const sankranti = (key) => festivalsOn(at(key), 'Asia/Kolkata').filter((e) => e.type === 'sankranti')
  assert.deepEqual(sankranti(f.festival).map((e) => e.sign), [9])
  assert.deepEqual(sankranti(f.ingress.slice(0, 10)), [])
  assert.ok(alertsOn(at(f.festival), 'Asia/Kolkata', []).some((e) => e.type === 'sankranti' && e.sign === 9))
  const { skyText } = await import('@/lib/push/server.js')
  assert.equal(skyText({ type: 'sankranti', sign: 9 }, 'en').title, 'Makar Sankranti today 🪁')
  // The years either side, for "14 or 15 January".
  for (const [y, g, ref] of [[2026, f.prev, '2026-01-14T15:07:19'], [2028, f.next, '2028-01-15T03:24:01']]) {
    near(g.ingress, new Date(`${ref}+05:30`), 5, `${y} Sun enters Makara (Swiss Ephemeris Lahiri)`)
    near(g.ingress, makarSankranti(y).ingress, 15, `${y} Sun enters Makara (lib/astro)`)
    assert.deepEqual(sankranti(g.festival).map((e) => e.sign), [9], `${y} festival day`)
  }
  assert.ok(f.prev.festival.endsWith('-14') && f.next.festival.endsWith('-15'))
})

test('Lunar eclipse, 20–21 February 2027: type, contacts, magnitude and visibility from India match the sky', () => {
  const f = EXPLAINERS['lunar-eclipse-february-2027'].facts
  const e = lunarEclipse(new Date('2027-02-01T00:00:00Z'))
  assert.equal(e.kind, f.type)
  near(f.p1, e.p1, 1, 'penumbral contact P1')
  near(f.peak, e.peak, 1, 'greatest eclipse')
  near(f.p4, e.p4, 1, 'penumbral contact P4')
  assert.equal(e.durationMin, f.durationMin)
  assert.equal(Number(e.penMag.toFixed(2)), f.penMag)
  assert.equal(e.umbMag > 0, f.umbral)
  assert.equal(e.u1, null)
  assert.equal(e.moon.tropicalSign, f.moonTropical)
  assert.equal(e.moon.siderealSign, f.moonSidereal)
  assert.equal(e.moon.nakshatra, f.nakshatra)
  assert.equal(e.india.every((c) => c.altPeak > 0 && c.altP1 > 0), f.visibleIndia)
  for (const id of f.endSeen) {
    const c = e.india.find((x) => x.id === id)
    assert.ok(c.altP4 > 0 && c.moonset > e.p4, `${id}: Moon up at the end`)
  }
  for (const id of f.endHidden) {
    const c = e.india.find((x) => x.id === id)
    assert.ok(c.altP4 < 0 && c.moonset < e.p4, `${id}: Moon set before the end`)
  }
  // Moon south of the shadow's centre: its northern edge is nearer the umbra.
  assert.equal(f.darkEdge, 'north')
  // The lunar month (amanta) at the eclipse.
  assert.equal(panchang('2027-02-20', { lat: 28.6139, lon: 77.209, tz: 'Asia/Kolkata' }).month.index, f.masa)
  // The site's eclipse list (the sign kit and /eclipse) puts it on the same IST day.
  assert.ok(yearFacts(2027).eclipses.some((x) => x.type === 'lunar' && x.kind === f.type && x.date === f.peak.slice(0, 10)))
  // The annular solar eclipse two weeks earlier is not visible from India.
  const delhi = cityById('delhi')
  const solar = eclipses(new Date('2027-02-01T00:00:00Z'), 10, delhi).find((x) => x.type === 'solar')
  assert.equal(solar.kind, f.solar.kind)
  assert.equal(day(solar.date), f.solar.date)
  assert.equal(solar.visible, f.solar.visibleIndia)
})

test('Sky explainers: every language has the same keys, twelve sign lines and no unfilled placeholder names', () => {
  const shape = (o) => (Array.isArray(o) ? o.map(shape) : o && typeof o === 'object' ? Object.fromEntries(Object.entries(o).map(([k, v]) => [k, shape(v)])) : typeof o)
  for (const [name, c] of Object.entries({ hi, bn })) assert.deepEqual(shape(c), shape(en), `${name} differs from en`)
  for (const slug of SKY_SLUGS) {
    for (const c of [en, hi, bn]) {
      assert.ok(c.articles[slug], slug)
      assert.equal(Object.keys(c.articles[slug].houses).length, 12)
      const vars = new Set(JSON.stringify(c.articles[slug]).match(/\{(\w+)\}/g) || [])
      for (const v of vars) assert.ok(c.vars.includes(v.slice(1, -1)), `${slug}: unknown placeholder ${v}`)
    }
  }
})

test('Sky explainers: links show only while the event is near', () => {
  assert.deepEqual(currentExplainers('2026-11-30'), [])
  const sankranti = 'makar-sankranti-january-2027'
  assert.deepEqual(currentExplainers('2026-12-31'), SKY_SLUGS.filter((s) => s !== sankranti))
  assert.deepEqual(currentExplainers('2027-01-14'), SKY_SLUGS)
  assert.equal(currentExplainers('2027-01-14')[0], sankranti) // soonest event first
  assert.deepEqual(currentExplainers('2027-01-21'), SKY_SLUGS.filter((s) => s !== sankranti))
  assert.deepEqual(currentExplainers('2027-02-15'), SKY_SLUGS.filter((s) => s !== sankranti))
  assert.deepEqual(currentExplainers('2027-03-10'), ['mercury-retrograde-february-2027'])
  assert.deepEqual(currentExplainers('2027-03-24'), [])
})

test('Bengali explainer text puts the part of the day before the time, so case endings join the digits', async () => {
  const { skyVars, fill, skyContent } = await import('@/lib/sky/content.js')
  const names = { mantra: () => 'মন্ত্র', nakshatra: () => 'নক্ষত্র' }
  for (const slug of SKY_SLUGS) {
    const text = JSON.stringify(fill(skyContent('bn').articles[slug], skyVars(slug, 'bn', names)))
    for (const bad of ['রাত্রি-এ', 'রাত-এ', 'ভোর-এ', 'সকাল-এ', 'ভোর-এর', 'রাত্রি-এর', 'দুপুর-এ', 'বিকাল-এ', 'সন্ধ্যা-এ']) assert.ok(!text.includes(bad), `${slug}: ${bad}`)
    assert.match(text, /(?:রাত|ভোর|সকাল|দুপুর|বিকাল|সন্ধ্যা) [০-৯]{1,2}:[০-৯]{2}/, slug)
  }
  const v = skyVars('mercury-retrograde-february-2027', 'bn', names)
  assert.equal(v.retroTime, 'রাত ১১:০৫')
  assert.equal(skyVars('makar-sankranti-january-2027', 'bn', names).ingressTime, 'রাত ৯:১০')
  // Hindi and English are unchanged
  assert.match(skyVars('lunar-eclipse-february-2027', 'hi', names).p1Time, /^रात 2:42$/)
  assert.match(skyVars('lunar-eclipse-february-2027', 'en', names).p1Time, /^2:42\s?am$/i)
})

test('every page that lists sky explainers is renewed each day and passes the day', async () => {
  const { readFileSync, readdirSync, statSync } = await import('node:fs')
  const { join } = await import('node:path')
  const pages = []
  const walk = (dir) => { for (const f of readdirSync(dir)) { const p = join(dir, f); if (statSync(p).isDirectory()) walk(p); else if (f === 'page.js') pages.push(p) } }
  walk('app')
  const using = pages.filter((p) => readFileSync(p, 'utf8').includes("from '@/components/sky/SkyLinks'"))
  assert.ok(using.length >= 4, using.join(','))
  for (const p of using) {
    const src = readFileSync(p, 'utf8')
    const r = src.match(/export const revalidate = (\d+)/)
    assert.ok(r && Number(r[1]) <= 86400, `${p}: export const revalidate (at most 86400; lib/dayExpiry.js)`)
    for (const tag of src.match(/<SkyLinks\b[^>]*>/g)) assert.match(tag, /\bday=\{/, `${p}: ${tag}`)
  }
})

test('Makar Sankranti in Hindi and Bengali: the Western sign is always called sayan, so it is not read as the Vedic Makara', () => {
  for (const [c, word] of [[hi, 'सायन'], [bn, 'সায়ন']]) {
    const text = JSON.stringify(c.articles['makar-sankranti-january-2027'])
    const uses = text.match(/.{0,24}\{tropSign\}/g)
    assert.ok(uses.length >= 3)
    for (const u of uses) assert.ok(u.includes(word), `unqualified {tropSign}: …${u}`)
  }
})

test('Makar Sankranti: Bengal\'s Poush Sankranti is not pinned to the pan-Indian festival day, and Magh is not said to begin "the next day"', () => {
  const a = bn.articles['makar-sankranti-january-2027']
  for (const s of [a.short, a.lead, a.description]) assert.ok(!/\{festivalDate\}[^।]*পৌষ সংক্রান্তি|পৌষ সংক্রান্তি[^।;]*\{festivalDate\}/.test(s), s)
  assert.ok(!/বাংলায় এদিন পৌষ সংক্রান্তি/.test(a.lead))
  for (const [c, bad] of [[en, 'Magh begins the next day'], [hi, 'अगले दिन से माघ'], [bn, 'পরদিন থেকে মাঘ']]) {
    assert.ok(!JSON.stringify(c.articles['makar-sankranti-january-2027']).includes(bad), bad)
  }
})

test('Sky explainers carry their own published and modified dates (page header, JSON-LD, sitemap)', async () => {
  const { pageDates } = await import('@/lib/seo.js')
  const d = (slug, locale = 'en') => pageDates('sky', locale, undefined, EXPLAINERS[slug])
  assert.deepEqual(d('makar-sankranti-january-2027'), { published: '2027-01-01T00:00:00+05:30', modified: '2027-01-01T00:00:00+05:30' })
  for (const slug of ['mercury-retrograde-february-2027', 'lunar-eclipse-february-2027']) {
    assert.deepEqual(d(slug, 'bn'), { published: '2026-12-31T00:00:00+05:30', modified: '2026-12-31T00:00:00+05:30' }, slug)
  }
  for (const slug of SKY_SLUGS) assert.ok(EXPLAINERS[slug].published <= EXPLAINERS[slug].modified && EXPLAINERS[slug].modified <= EXPLAINERS[slug].showFrom.replace(/^2026-12-01$/, '9999'), slug)
  const src = (await import('node:fs')).readFileSync('app/[locale]/sky/[slug]/page.js', 'utf8')
  assert.equal((src.match(/own: EXPLAINERS\[slug\]|pageDates\('sky', locale, undefined, EXPLAINERS\[slug\]\)/g) || []).length, 3)
})
