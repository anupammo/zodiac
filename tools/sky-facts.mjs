// Prints the computed facts behind the sky explainers (/sky/<slug>) in India time.
// Run: node --import ./tests/alias.mjs tools/sky-facts.mjs
// tests/unit/sky.test.mjs checks the published facts (lib/sky/explainers.js) against these.
import { mercuryRetro, lunarEclipse, solarEclipse, makarSankranti, ist } from '@/lib/sky/compute.js'
import { festivalsOn } from '@/lib/astro/index.js'
import { SIGNS } from '@/lib/cosmic/data.js'
import fs from 'node:fs'
const en = JSON.parse(fs.readFileSync(new URL('../messages/en.json', import.meta.url), 'utf8'))

const dms = (d) => `${Math.floor(d)}°${String(Math.floor((d % 1) * 60)).padStart(2, '0')}′`
const from = new Date('2027-01-15T00:00:00Z')

const m = mercuryRetro(from)
console.log('Mercury retrograde (geocentric, apparent)')
console.log(`  stations retrograde  ${ist(m.retro)} IST`)
console.log(`  stations direct      ${ist(m.direct)} IST`)
for (const z of ['tropical', 'sidereal']) {
  const f = m[z]
  console.log(`  ${z.padEnd(9)} ${SIGNS[f.retroSign]} ${dms(f.retroDeg)} -> ${SIGNS[f.directSign]} ${dms(f.directDeg)}; back into ${SIGNS[f.directSign]} ${f.backInto ? ist(f.backInto) + ' IST' : '(no sign change)'}`)
}

const e = lunarEclipse(new Date('2027-02-01T00:00:00Z'))
console.log(`\nLunar eclipse: ${e.kind}`)
console.log(`  penumbral begins (P1) ${ist(e.p1)} IST`)
if (e.u1) console.log(`  partial begins (U1)   ${ist(e.u1)} IST`)
console.log(`  greatest eclipse      ${ist(e.peak)} IST`)
if (e.u4) console.log(`  partial ends (U4)     ${ist(e.u4)} IST`)
console.log(`  penumbral ends (P4)   ${ist(e.p4)} IST`)
console.log(`  duration ${e.durationMin} min; penumbral magnitude ${e.penMag.toFixed(3)}; umbral magnitude ${e.umbMag.toFixed(3)}`)
console.log(`  Moon in ${SIGNS[e.moon.tropicalSign]} (tropical), ${SIGNS[e.moon.siderealSign]} (sidereal), nakshatra ${en.astro.names.nakshatra[e.moon.nakshatra]}`)
console.log('  India (Moon altitude at P1 / peak / P4; moonset; sunrise):')
for (const c of e.india) console.log(`    ${c.id.padEnd(19)} ${c.altP1.toFixed(0).padStart(3)}° ${c.altPeak.toFixed(0).padStart(3)}° ${c.altP4.toFixed(0).padStart(3)}°  set ${ist(c.moonset).slice(11)}  sunrise ${ist(c.sunrise).slice(11)}`)
const allPeak = e.india.every((c) => c.altPeak > 0)
console.log(`  visible at greatest eclipse from every listed Indian city: ${allPeak}`)

const s = solarEclipse(new Date('2027-02-01T00:00:00Z'))
console.log(`\nSolar eclipse: ${s.kind}, peak ${ist(s.peak)} IST at ${s.lat.toFixed(1)}, ${s.lon.toFixed(1)}`)
console.log(`\nMercury shadow: from ${ist(m.shadowFrom)} IST to ${ist(m.shadowTo)} IST`)

console.log('\nMakar Sankranti (Sun enters sidereal Makara, Lahiri ayanamsa as lib/astro)')
console.log('  (true Lahiri ayanamsa, as Swiss Ephemeris SE_SIDM_LAHIRI, to within seconds; explainers.js publishes the Swiss Ephemeris minute)')
for (const y of [2026, 2027, 2028]) {
  const k = makarSankranti(y)
  const kept = [14, 15, 16].map((d) => `${y}-01-${d}`).find((d) => festivalsOn(Date.parse(`${d}T12:00:00+05:30`), 'Asia/Kolkata').some((e) => e.type === 'sankranti' && e.sign === 9))
  console.log(`  ${y}: enters ${ist(k.ingress)} IST; kept ${kept} (festivalsOn); Sun then ${SIGNS[k.tropicalSign]} ${dms(k.tropicalDeg)} tropical; December solstice ${ist(k.solstice)} IST`)
}
