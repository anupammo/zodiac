// Sky explainers (/sky/<slug>): every published fact must match the sky as computed by
// astronomy-engine, and every language must carry the same structure.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { EXPLAINERS, SKY_SLUGS, currentExplainers, istDate } from '@/lib/sky/explainers.js'
import { mercuryRetro, lunarEclipse, ist } from '@/lib/sky/compute.js'
import { eclipses, panchang } from '@/lib/astro/index.js'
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
  assert.deepEqual(currentExplainers('2027-02-15'), SKY_SLUGS)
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
  // Hindi and English are unchanged
  assert.match(skyVars('lunar-eclipse-february-2027', 'hi', names).p1Time, /^रात 2:42$/)
  assert.match(skyVars('lunar-eclipse-february-2027', 'en', names).p1Time, /^2:42\s?am$/i)
})

test('every page that lists sky explainers is rebuilt at least hourly and passes the day', async () => {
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
    assert.ok(r && Number(r[1]) <= 3600, `${p}: export const revalidate (at most 3600)`)
    for (const tag of src.match(/<SkyLinks\b[^>]*>/g)) assert.match(tag, /\bday=\{/, `${p}: ${tag}`)
  }
})
