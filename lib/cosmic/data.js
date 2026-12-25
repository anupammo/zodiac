// Light, language-neutral astrology tables and numerology (no astronomy code),
// safe to import from any page. lib/cosmic/index.js re-exports all of it.

export const SIGNS = ['aries', 'taurus', 'gemini', 'cancer', 'leo', 'virgo', 'libra', 'scorpio', 'sagittarius', 'capricorn', 'aquarius', 'pisces']
export const ELEMENT = ['fire', 'earth', 'air', 'water']
export const elementOf = (signIndex) => ELEMENT[signIndex % 4]
// Traditional rulers (used for remedies in both systems).
export const RULER = ['Mars', 'Venus', 'Mercury', 'Moon', 'Sun', 'Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn', 'Saturn', 'Jupiter']
export const WEEKDAY_LORD = ['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn']

// Colour keys → swatch hex (names live in messages: cosmic.colors.*).
export const COLOR_HEX = {
  red: '#d62828', orange: '#f77f00', gold: '#d4af37', white: '#f8f9fa', silver: '#c0c0c0', cream: '#fff3d6',
  coral: '#ff7f50', green: '#2a9d55', yellow: '#f4c430', pink: '#ff8fab', skyBlue: '#87ceeb', black: '#222222',
  navy: '#1d3557', grey: '#8d99ae', brown: '#8b5a2b', purple: '#7b2cbf',
}

// Planet remedies. Stones: the classical gem, then an affordable substitute (upratna).
export const REMEDY = {
  Sun:     { colors: ['orange', 'red', 'gold'],      stone: 'ruby',           alt: 'garnet',      metal: 'gold',   day: 0, dir: 'E',  number: 1 },
  Moon:    { colors: ['white', 'silver', 'cream'],   stone: 'pearl',          alt: 'moonstone',   metal: 'silver', day: 1, dir: 'NW', number: 2 },
  Mars:    { colors: ['red', 'coral', 'orange'],     stone: 'redCoral',       alt: 'carnelian',   metal: 'copper', day: 2, dir: 'S',  number: 9 },
  Mercury: { colors: ['green', 'skyBlue'],           stone: 'emerald',        alt: 'peridot',     metal: 'brass',  day: 3, dir: 'N',  number: 5 },
  Jupiter: { colors: ['yellow', 'gold', 'orange'],   stone: 'yellowSapphire', alt: 'citrine',     metal: 'gold',   day: 4, dir: 'NE', number: 3 },
  Venus:   { colors: ['white', 'pink', 'skyBlue'],   stone: 'diamond',        alt: 'whiteZircon', metal: 'silver', day: 5, dir: 'SE', number: 6 },
  Saturn:  { colors: ['navy', 'black', 'purple'],    stone: 'blueSapphire',   alt: 'amethyst',    metal: 'iron',   day: 6, dir: 'W',  number: 8 },
  Rahu:    { colors: ['grey', 'navy'],               stone: 'hessonite',      alt: 'orangeZircon', metal: 'lead',  day: 6, dir: 'SW', number: 4 },
  Ketu:    { colors: ['brown', 'grey'],              stone: 'catsEye',        alt: 'tigersEye',   metal: 'iron',   day: 2, dir: 'NW', number: 7 },
}
// Vedic colour of each weekday (from its ruling planet).
export const WEEKDAY_COLORS = [['orange', 'red'], ['white', 'silver'], ['red', 'coral'], ['green'], ['yellow', 'gold'], ['white', 'pink'], ['navy', 'black']]

// Classical gochar: houses (from the Moon sign) where each planet supports.
export const GOOD_HOUSES = {
  Sun: [3, 6, 10, 11], Moon: [1, 3, 6, 7, 10, 11], Mars: [3, 6, 11], Mercury: [2, 4, 6, 8, 10, 11],
  Jupiter: [2, 5, 7, 9, 11], Venus: [1, 2, 3, 4, 5, 8, 9, 11, 12], Saturn: [3, 6, 11], Rahu: [3, 6, 11], Ketu: [3, 6, 11],
}

// ── Numerology (Pythagorean) ────────────────────────────────────────────────
const digits = (n) => String(n).split('').reduce((a, c) => a + Number(c), 0)
export function reduceNum(n, masters = true) {
  while (n > 9 && !(masters && (n === 11 || n === 22 || n === 33))) n = digits(n)
  return n
}
export function lifePath(dob) {
  if (!dob) return null
  const [y, m, d] = dob.split('-').map(Number)
  return reduceNum(reduceNum(y) + reduceNum(m) + reduceNum(d))
}
export function personalNumbers(dob, key) {
  if (!dob) return null
  const [, bm, bd] = dob.split('-').map(Number)
  const [y, m, d] = key.split('-').map(Number)
  const year = reduceNum(reduceNum(bm) + reduceNum(bd) + reduceNum(y), false)
  const month = reduceNum(year + m, false)
  const day = reduceNum(month + d, false)
  return { year, month, day }
}


// ── Relationships ───────────────────────────────────────────────────────────
// Element harmony: same or complementary (fire–air, earth–water) flow easily.
const EL_SCORE = { 'fire-fire': 4, 'earth-earth': 4, 'air-air': 4, 'water-water': 4, 'air-fire': 5, 'earth-water': 5, 'earth-fire': 2, 'fire-water': 2, 'air-earth': 2, 'air-water': 3 }
export const elementPair = (a, b) => [a, b].sort().join('-')
/** harmony() before rounding: element score plus aspect bonus (used to break ties). */
export function harmonyRaw(signA, signB) {
  const ia = SIGNS.indexOf(signA), ib = SIGNS.indexOf(signB)
  if (ia < 0 || ib < 0) return null
  const pair = elementPair(elementOf(ia), elementOf(ib))
  const dist = Math.min((ib - ia + 12) % 12, (ia - ib + 12) % 12)
  // Trines (4) and sextiles (2) help; squares (3) and the 6-8 (5) add friction.
  const aspect = { 0: 0, 1: -0.5, 2: 0.5, 3: -1, 4: 1, 5: -1, 6: 0.5 }[dist]
  return { pair, aspect: dist, raw: EL_SCORE[pair] + aspect }
}
export function harmony(signA, signB) {
  const h = harmonyRaw(signA, signB)
  if (!h) return null
  return { pair: h.pair, aspect: h.aspect, score: clampN(Math.round(h.raw), 1, 5) }
}
const clampN = (n, a, b) => Math.max(a, Math.min(b, n))
