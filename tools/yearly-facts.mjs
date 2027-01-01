// Prints the computed sky of a year for the yearly forecast pages (lib/yearly/facts.js):
// the sign-independent sky per system, then every sign's months in its own houses.
// Writers work from this output (docs/YEARLY_2027.md "For writers").
//
//   node --import ./tests/alias.mjs tools/yearly-facts.mjs [year] [system] [sign]
//   e.g. tools/yearly-facts.mjs 2027 vedic aries      (defaults: 2027, both systems, all signs)
//   add --sky to print only the sign-independent part, --json for machine-readable output.
import { skyYear, signYear, SYSTEMS } from '@/lib/yearly/facts'
import { SIGN_SLUGS } from '@/lib/signSlugs'

const args = process.argv.slice(2)
const flags = new Set(args.filter((a) => a.startsWith('--')))
const [yearArg, sysArg, signArg] = args.filter((a) => !a.startsWith('--'))
const year = Number(yearArg || 2027)
const systems = sysArg && sysArg !== 'all' ? [sysArg] : SYSTEMS
const slugs = signArg ? [signArg] : SIGN_SLUGS

const WEST = ['Aries', 'Taurus', 'Gemini', 'Cancer', 'Leo', 'Virgo', 'Libra', 'Scorpio', 'Sagittarius', 'Capricorn', 'Aquarius', 'Pisces']
const VED = ['Mesha', 'Vrishabha', 'Mithuna', 'Karka', 'Simha', 'Kanya', 'Tula', 'Vrishchika', 'Dhanu', 'Makara', 'Kumbha', 'Meena']
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const name = (sys, i) => (sys === 'vedic' ? VED : WEST)[i]
const ord = (h) => `${h}${h === 1 ? 'st' : h === 2 ? 'nd' : h === 3 ? 'rd' : 'th'}`
const d = (k) => `${Number(k.slice(8, 10))} ${MON[Number(k.slice(5, 7)) - 1]}`

if (flags.has('--json')) {
  const out = {}
  for (const sys of systems) {
    const { _days, ...sky } = skyYear(year, sys)
    out[sys] = { sky, signs: Object.fromEntries(slugs.map((s) => [s, signYear(year, sys, s)])) }
  }
  console.log(JSON.stringify(out, null, 1))
  process.exit(0)
}

for (const sys of systems) {
  const sky = skyYear(year, sys)
  console.log(`\n══ ${year} · ${sys} (${sys === 'vedic' ? 'sidereal, Lahiri; Rahu/Ketu mean nodes' : 'tropical'}) ══`)
  console.log('Slow bodies by sign:')
  for (const b of sys === 'vedic' ? ['Jupiter', 'Saturn', 'Rahu', 'Ketu'] : ['Jupiter', 'Saturn']) {
    console.log(`  ${b.padEnd(8)} ${sky.segments[b].map((x) => `${name(sys, x.sign)} ${d(x.from)}–${d(x.to)}`).join(' | ')}`)
  }
  console.log('Ingresses (IST):')
  for (const e of sky.ingresses.filter((x) => x.body !== 'Sun')) {
    console.log(`  ${e.at.replace('T', ' ')}  ${e.body.padEnd(8)} → ${name(sys, e.to)}${e.retro ? ' (retrograde, backwards)' : ''}${e.nearMidnight ? '  ! near midnight: date may move with the ayanamsa fix' : ''}`)
  }
  console.log('Stations (IST):')
  for (const s of sky.stations) console.log(`  ${s.at.replace('T', ' ')}  ${s.body.padEnd(8)} ${s.type.padEnd(6)} in ${name(sys, s.sign)}`)
  console.log('Retrograde windows:')
  for (const w of sky.retro) console.log(`  ${w.body.padEnd(8)} ${d(w.from)} ${w.from.slice(0, 4)} – ${d(w.to)} ${w.to.slice(0, 4)}  ${name(sys, w.sign)}${w.endSign !== w.sign ? ` → ${name(sys, w.endSign)}` : ''}`)
  console.log('Eclipses (IST, greatest eclipse):')
  for (const e of sky.eclipses) console.log(`  ${e.at.replace('T', ' ')}  ${e.type} ${e.kind} in ${name(sys, e.sign)}`)
  console.log('Sun by month (main sign; ingress):')
  console.log('  ' + sky.sun.map((s) => `${MON[s.month]} ${name(sys, s.main)}${s.ingress ? ` (→${name(sys, s.ingress.to)} ${d(s.ingress.date)})` : ''}`).join(', '))
  if (flags.has('--sky')) continue

  for (const slug of slugs) {
    const y = signYear(year, sys, slug)
    console.log(`\n── ${name(sys, y.index)} (${slug}) · ${sys} ──`)
    const yh = Object.entries(y.yearHouses).map(([b, h]) => `${b} ${ord(h)}`).join(', ')
    console.log(`  Year houses (longest stay): ${yh}`)
    for (const [b, segs] of Object.entries(y.glance)) console.log(`    ${b.padEnd(8)} ${segs.map((x) => `${ord(x.house)} ${d(x.from)}–${d(x.to)}`).join(' | ')}`)
    console.log(`  Energy: ${y.energy.map((e, m) => `${MON[m]} ${e}`).join(' ')}`)
    console.log(`  Best: ${y.best.map((m) => MON[m]).join(', ')} · Pace yourself: ${y.pace.map((m) => MON[m]).join(', ')}`)
    for (const m of y.months) {
      const pos = y.months && Object.entries(m.stay).filter(([b]) => b !== 'Ketu').map(([b, s]) => `${b.slice(0, 2)}${s.start}${s.end !== s.start ? `→${s.end}` : ''}`).join(' ')
      const ev = [
        m.sun.ingress && `Sun→${ord(m.sun.ingress.house)} ${d(m.sun.ingress.date)}`,
        ...m.ingresses.filter((e) => e.body !== 'Sun' && e.body !== 'Ketu').map((e) => `${e.body}→${ord(e.house)} ${d(e.date)}${e.retro ? ' (Rx)' : ''}`),
        ...m.stations.map((s) => `${s.body} ${s.type} ${d(s.date)} (${ord(s.house)})`),
        ...m.eclipses.map((e) => `${e.type} eclipse ${d(e.date)} (${ord(e.house)})`),
      ].filter(Boolean)
      console.log(`  ${MON[m.month]}  Sun ${ord(m.sun.house).padEnd(4)} ${m.tone.padEnd(6)} e${m.energy} (${m.score.toFixed(2).padStart(5)})  ${pos}${ev.length ? `  · ${ev.join('; ')}` : ''}`)
    }
    const kd = y.keyDates.filter((k) => k.kind !== 'ingress' || k.body !== 'Mars' || true)
    console.log(`  Key dates: ${kd.map((k) => `${d(k.date)} ${k.kind === 'eclipse' ? `${k.type} eclipse` : k.kind === 'station' ? `${k.body} ${k.type}` : `${k.body}→${ord(k.house)}`}${k.sky ? ` [/sky/${k.sky}]` : ''}`).join('; ')}`)
  }
}
