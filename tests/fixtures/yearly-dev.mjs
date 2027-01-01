// DEV / TEST FIXTURE, not content: a complete English-like language object for
// content/yearly/schema.js, so the engine and pages can be built, tested and looked at
// before the writers' files are ready. Real names and labels (they drive every fact
// line and the layout); pool and per-sign texts are neutral filler of the right length
// with every required placeholder. Never imported by the app.
//   import devText from '../fixtures/yearly-dev.mjs'   (unit tests)
//   node --import ./tests/alias.mjs tests/fixtures/yearly-dev.mjs > content/yearly/en.js
//     (local screenshots only: never commit that file)
import { SCHEMA } from '../../content/yearly/schema.js'

const SIGNS = {
  western: ['Aries', 'Taurus', 'Gemini', 'Cancer', 'Leo', 'Virgo', 'Libra', 'Scorpio', 'Sagittarius', 'Capricorn', 'Aquarius', 'Pisces'],
  vedic: ['Mesha', 'Vrishabha', 'Mithuna', 'Karka', 'Simha', 'Kanya', 'Tula', 'Vrishchika', 'Dhanu', 'Makara', 'Kumbha', 'Meena'],
}
const SLUGS = ['aries', 'taurus', 'gemini', 'cancer', 'leo', 'virgo', 'libra', 'scorpio', 'sagittarius', 'capricorn', 'aquarius', 'pisces']
const ORD = ['1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th', '9th', '10th', '11th', '12th']
const AREA = ['self and fresh starts', 'money habits and values', 'learning and neighbours', 'home and roots', 'creativity and joy', 'daily work and routines',
  'close partnerships', 'shared resources and change', 'travel and big ideas', 'aims and public life', 'friends and hopes', 'rest and reflection']

const FIXED = {
  'names.system.western': 'Western (tropical)', 'names.system.vedic': 'Vedic (sidereal)',
  'meta.hubTitle.western': 'Horoscope {year}: Yearly Predictions for All 12 Signs',
  'meta.hubTitle.vedic': 'Rashifal {year}: Vedic Yearly Horoscope for All 12 Rashis',
  'meta.hubDescription.western': 'Your {year} horoscope, month by month, from the real sky of the year: best months, months to pace yourself and key dates for every sign.',
  'meta.hubDescription.vedic': 'Vedic rashifal {year} for all twelve rashis from the sidereal sky: Jupiter, Saturn, Rahu and Ketu through your year, month by month.',
  'meta.signTitle.western': '{sign} Horoscope {year}: Yearly & Monthly Predictions',
  'meta.signTitle.vedic': '{sign} Rashifal {year}: Vedic {alias} Yearly Horoscope',
  'meta.shareText.western': 'My {sign} {year}, month by month',
  'meta.shareText.vedic': 'My {sign} rashifal {year}, month by month',
  'ui.crumbHub.western': 'Horoscope {year}', 'ui.crumbHub.vedic': 'Rashifal {year}',
  'ui.crumbSign.western': '{sign} {year}', 'ui.crumbSign.vedic': '{sign} {year}',
  'ui.hubEyebrow.western': 'Yearly horoscope', 'ui.hubEyebrow.vedic': 'Vedic yearly rashifal',
  'ui.hubH1.western': 'Your {year}, sign by sign', 'ui.hubH1.vedic': 'Rashifal {year} for every rashi',
  'ui.hubLead.western': 'Enter your date of birth to find your sign and see how your {year} may unfold, month by month.',
  'ui.hubLead.vedic': 'Enter your date of birth to find your sidereal sign and see how your {year} may unfold, month by month.',
  'ui.resultEyebrow': 'Your {year} at a glance', 'ui.readFull': 'Read the full {sign} {year} forecast',
  'ui.otherSystem': 'Read the {system} version', 'ui.gridTitle.western': 'All 12 signs in {year}', 'ui.gridTitle.vedic': 'All 12 rashis in {year}',
  'ui.gridLead': 'Already know your sign? Pick it below for the full month-by-month forecast of {year}.',
  'ui.skyTitle': 'The sky of {year} for everyone', 'ui.best': 'Best months', 'ui.pace': 'Pace yourself', 'ui.energy': 'Your year, month by month',
  'ui.energyHint': 'Bars show each month relative to your own year, not a score against other signs.',
  'ui.tone.ease': 'Ease', 'ui.tone.steady': 'Steady', 'ui.tone.focus': 'Focus',
  'ui.toneHint.ease': 'One of the smoother stretches of your year', 'ui.toneHint.steady': 'An even month with room to build',
  'ui.toneHint.focus': 'A month that asks for more care than most',
  'ui.signEyebrow.western': '{year} yearly horoscope', 'ui.signEyebrow.vedic': '{year} Vedic rashifal',
  'ui.signH1.western': '{sign} Horoscope {year}', 'ui.signH1.vedic': '{sign} Rashifal {year}',
  'ui.glance': 'At a glance', 'ui.themes': 'Key themes of {year}', 'ui.themeLove': 'Love and relationships', 'ui.themeWork': 'Work and money habits',
  'ui.themeWellbeing': 'Wellbeing and routines', 'ui.yearSky': 'Your {year} sky', 'ui.months': 'Month by month',
  'ui.monthHeading': '{month} {year}: {title}', 'ui.inTheSky': 'In the sky', 'ui.leanInto': 'Lean into', 'ui.goGently': 'Go gently with',
  'ui.jump': 'Jump to a month', 'ui.keyDates': 'Key dates of {year}', 'ui.keyDatesLead': 'The slow planets, every station and every eclipse of {year}, in your houses.',
  'ui.skyLink': 'Read more', 'ui.faq': 'Questions', 'ui.switchTo.western': 'Read the Western {sign} {year}', 'ui.switchTo.vedic': 'Read the Vedic {sign} {year}',
  'ui.moonSignNote': 'Rashifal is traditionally read from your Moon sign. Your date of birth gives your sidereal Sun sign, {sign}; if you know your Moon sign, read that page too.',
  'ui.moonSignLink': 'Find your Moon sign',
  'ui.method.western': 'Computed from the real {year} sky with the tropical zodiac and whole-sign houses counted from your sun sign. Dates are India time. Months are compared within your own year.',
  'ui.method.vedic': 'Computed from the real {year} sky with the sidereal zodiac (Lahiri ayanamsa), mean Rahu and Ketu, and whole-sign houses from your rashi. Dates are India time and may differ by a day from printed panchangs.',
  'ui.disclaimer': 'A reflective guide to the tendencies of the year, for reflection and fun. It is not medical, legal or financial advice.',
  'ui.ctaTitle': 'Keep your {year} close', 'ui.ctaLead': 'Remember {sign} on this device, add the app to your home screen and get a gentle morning note for your sign.',
  'ui.ctaSave': 'Remember {sign}', 'ui.ctaSaved': '{sign} is saved', 'ui.ctaInstall': 'Install the app',
  'ui.ctaInstallHint': 'Opens like an app from your home screen, and works offline.', 'ui.ctaSignIn': 'Sign in with Google',
  'ui.ctaSignInHint': 'Keeps your profiles, family and plans in sync across your devices.',
  'ui.ctaRemind': 'Morning reminder for {sign}', 'ui.ctaRemindHint': 'One short note each morning, and your month ahead on the 1st.',
  'ui.eclipseKind.total': 'total', 'ui.eclipseKind.annular': 'annular', 'ui.eclipseKind.partial': 'partial', 'ui.eclipseKind.hybrid': 'hybrid', 'ui.eclipseKind.penumbral': 'penumbral',
  'ui.listAnd': 'and', 'ui.updated': 'Updated for {year}', 'ui.draft': 'Draft: the texts of this page are still being written.',
  'fact.inHouse': '{planet} in your {house_o} house ({area})', 'fact.ingress': '{date}: {planet} enters {sign}, your {house_o} house',
  'fact.ingressBack': '{date}: {planet} moves back into {sign}, your {house_o} house', 'fact.nodesIngress': '{date}: Rahu and Ketu move, Rahu into your {house_o} house',
  'fact.retro': '{date}: {planet} turns retrograde in your {house_o} house', 'fact.direct': '{date}: {planet} turns direct in your {house_o} house',
  'fact.retroWindow': '{planet} retrograde {from} – {to}', 'fact.eclipseSolar': '{date}: {kind} solar eclipse in your {house_o} house',
  'fact.eclipseLunar': '{date}: {kind} lunar eclipse in your {house_o} house', 'fact.sunShift': '{date}: the Sun moves into your {house_o} house ({area})',
  'fact.skyIngress': '{date}: {planet} enters {sign}', 'fact.skyStation.retro': '{date}: {planet} turns retrograde in {sign}',
  'fact.skyStation.direct': '{date}: {planet} turns direct in {sign}', 'fact.skyEclipse.solar': '{date}: {kind} solar eclipse in {sign}',
  'fact.skyEclipse.lunar': '{date}: {kind} lunar eclipse in {sign}',
}

// Neutral sentences for filler (tone-safe; no advice, no promises).
const BANK = [
  'This part of the year may invite a slower, kinder pace.', 'Small steps you repeat tend to add up.', 'Notice what feels easy and make room for it.',
  'It can be a good time to tidy one corner of your life.', 'Conversations with people you trust may bring fresh ideas.', 'A simple routine can make busy days feel calmer.',
  'Curiosity tends to open more doors than pressure.', 'Give new plans a little time before deciding.', 'What you enjoy doing is worth protecting.',
  'Rest counts as part of the work.', 'Look back at what has already grown.', 'Keep one thing light and playful.',
]
function filler(n, key) {
  let h = 0
  for (const c of key) h = (h * 31 + c.charCodeAt(0)) >>> 0
  const out = []
  let count = 0
  for (let i = 0; count < n; i++) {
    const s = BANK[(h + i * 7) % BANK.length].split(' ')
    out.push(...s)
    count += s.length
  }
  return out.slice(0, n).join(' ').replace(/[,.]?$/, '.')
}
function textFor(path, spec) {
  if (FIXED[path]) return FIXED[path]
  let m
  if ((m = path.match(/^names\.planet\.(\w+)\.(\w+)\.(n|g)$/))) return m[3] === 'n' ? m[2] : `${m[2]}'s`
  if ((m = path.match(/^names\.sign\.(\w+)\.(\w+)\.(n|g|l)$/))) { const n = SIGNS[m[1]][SLUGS.indexOf(m[2])]; return m[3] === 'n' ? n : m[3] === 'g' ? `${n}'s` : `in ${n}` }
  if ((m = path.match(/^names\.house\.(\d+)\.(n|o)$/))) return ORD[m[1] - 1]
  if ((m = path.match(/^names\.area\.(\d+)$/))) return AREA[m[1] - 1]
  const req = spec.req.map((p) => `{${p}}`)
  if (spec.chars && !spec.words) {
    const base = `${req.join(' ')} ${path.split('.').slice(-2).join(' ')}`.trim()
    return base.slice(0, spec.chars[1])
  }
  const [lo, hi] = spec.words || [4, 12]
  const n = Math.max(lo, Math.min(hi, Math.round((lo + hi) / 2))) - req.length
  let s = `${req.length ? `${req.join(' ')}: ` : ''}${filler(Math.max(1, n), path)}`
  if (spec.chars) s = s.slice(0, spec.chars[1] - 1).replace(/\s+\S*$/, '') + '.'
  return s.charAt(0).toUpperCase() + s.slice(1)
}
function build(spec, path = '') {
  const at = (k) => (path ? `${path}.${k}` : String(k))
  switch (spec.kind) {
    case 'text': return textFor(path, spec)
    case 'list': return Array.from({ length: spec.n }, (_, i) => build(spec.item, at(i)))
    case 'pairs': return Array.from({ length: spec.n }, (_, i) => [build(spec.q, `${at(i)}.q`), build(spec.a, `${at(i)}.a`)])
    case 'map': return Object.fromEntries(spec.keys.map((k) => [k, build(spec.item, at(k))]))
    case 'obj': return Object.fromEntries(Object.entries(spec.fields).map(([k, v]) => [k, build(v, at(k))]))
    default: throw new Error(spec.kind)
  }
}

export default function devText() { return build(SCHEMA) }

if (import.meta.url === `file://${process.argv[1]}`) {
  process.stdout.write(`// LOCAL DEV FIXTURE (tests/fixtures/yearly-dev.mjs). Do not commit.\nexport const READY = true\n\nexport default ${JSON.stringify(devText(), null, 2)}\n`)
}
