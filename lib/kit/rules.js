// The sign kit: one documented rule set for every "lucky" and "go easy on" value
// shown for a sun sign (gemstone, metal, colours, numbers, day, direction), its
// best and most challenging matches, and today's small luck values. Light and
// language-neutral (keys only: names live in messages, cosmic.*), safe on the client.
//
// RULE SET
// 1. Each sign uses its traditional ruler (RULER in lib/cosmic/data.js; Scorpio
//    Mars, Aquarius Saturn, Pisces Jupiter), looked up in the existing REMEDY table.
//    BEST = the ruler's stone, substitute stone, metal, colours, weekday, direction.
// 2. GO EASY ON = the ruler's natural enemies (naisargika maitri, Brihat Parashara
//    Hora Shastra ch. 3; MAITRI below), looked up in the same REMEDY table, minus
//    anything that is the ruler's own or a friend's (so best and avoid never overlap).
//    The Moon has no natural enemies: Cancer falls back to the lord of its 8th
//    house (Saturn), and the page says so.
// 3. LUCKY NUMBERS = the ruler's number first, then the sign's traditional numbers
//    (TRADITION_NUMBERS) whose digit sum is not an enemy's number; at most four.
//    UNLUCKY = the enemies' numbers that no lucky number reduces to.
// 4. Hessonite (Gomed) and cat's eye (Lehsunia) are never "best" or "avoid" here:
//    they only appear, with blue sapphire, in the "consult an astrologer" note.
// 5. MATCHES (lib/kit/matches.js) rank by the checker's percentages (lib/compat.js);
//    harmony() (element + aspect) breaks ties and gives the one-line reason.
import { SIGNS, RULER, REMEDY, WEEKDAY_COLORS, WEEKDAY_LORD, elementOf } from '@/lib/cosmic/data'

export const MAITRI = {
  Sun:     { friends: ['Moon', 'Mars', 'Jupiter'], enemies: ['Venus', 'Saturn'] },
  Moon:    { friends: ['Sun', 'Mercury'],          enemies: [] },
  Mars:    { friends: ['Sun', 'Moon', 'Jupiter'],  enemies: ['Mercury'] },
  Mercury: { friends: ['Sun', 'Venus'],            enemies: ['Moon'] },
  Jupiter: { friends: ['Sun', 'Moon', 'Mars'],     enemies: ['Mercury', 'Venus'] },
  Venus:   { friends: ['Mercury', 'Saturn'],       enemies: ['Sun', 'Moon'] },
  Saturn:  { friends: ['Mercury', 'Venus'],        enemies: ['Sun', 'Moon', 'Mars'] },
}

// The sign's traditional lucky numbers (input to rule 3; the page shows the result).
export const TRADITION_NUMBERS = {
  aries: [1, 9, 19], taurus: [2, 6, 9], gemini: [3, 5, 12], cancer: [2, 3, 15], leo: [1, 10, 19], virgo: [3, 6, 15],
  libra: [4, 6, 13], scorpio: [8, 11, 18], sagittarius: [6, 9, 12], capricorn: [4, 8, 13], aquarius: [4, 7, 11], pisces: [3, 9, 12],
}

// Stones shown only inside the caution note (strong stones, chart reading first).
export const STRONG_STONES = ['blueSapphire', 'catsEye', 'hessonite']

export const digitRoot = (n) => { while (n > 9) n = String(n).split('').reduce((a, c) => a + Number(c), 0); return n }
const uniq = (xs) => [...new Set(xs)]

/** The planets whose remedies a sign should go easy on (rule 2). */
export function avoidPlanets(i) {
  const e = MAITRI[RULER[i]].enemies
  return e.length ? e.slice() : [RULER[(i + 7) % 12]]
}

const kitCache = new Map()
/** The Lucky & Avoid kit of a sign slug (keys only). */
export function signKit(slug) {
  if (kitCache.has(slug)) return kitCache.get(slug)
  const i = SIGNS.indexOf(slug)
  if (i < 0) return null
  const ruler = RULER[i]
  const R = REMEDY[ruler]
  const F = MAITRI[ruler].friends
  const P = avoidPlanets(i)
  const fallback = MAITRI[ruler].enemies.length === 0

  const friendColors = new Set(F.flatMap((f) => REMEDY[f].colors))
  const notColors = new Set([...R.colors, ...friendColors, R.metal])
  const avoidColors = []
  for (let k = 0; k < 3; k++) {
    for (const p of P) {
      const c = REMEDY[p].colors[k]
      if (c && !notColors.has(c) && !avoidColors.includes(c) && avoidColors.length < 3) avoidColors.push(c)
    }
  }
  const enemyNums = P.map((p) => REMEDY[p].number)
  const numbers = uniq([R.number, ...TRADITION_NUMBERS[slug].filter((n) => !enemyNums.includes(digitRoot(n)))]).slice(0, 4)
  const roots = numbers.map(digitRoot)

  const kit = {
    slug, index: i, ruler, avoidPlanets: P, fallback, element: elementOf(i),
    best: { stone: R.stone, alt: R.alt, metal: R.metal, colors: R.colors.slice(), numbers, day: R.day, dir: R.dir },
    avoid: {
      stones: P.map((p) => REMEDY[p].stone),
      metals: uniq(P.map((p) => REMEDY[p].metal)).filter((m) => m !== R.metal && !F.some((f) => REMEDY[f].metal === m)),
      colors: avoidColors,
      numbers: uniq(enemyNums.filter((n) => !roots.includes(n))).sort((a, b) => a - b),
      days: uniq(P.map((p) => REMEDY[p].day)).filter((d) => d !== R.day),
      dirs: uniq(P.map((p) => REMEDY[p].dir)).filter((d) => d !== R.dir),
    },
  }
  kitCache.set(slug, kit)
  return kit
}

const enemyCache = new Map()
/** Every colour of the avoided planets that is not the ruler's own or a friend's (the full rule-2 set). */
export function enemyColors(kit) {
  if (enemyCache.has(kit.slug)) return enemyCache.get(kit.slug)
  const R = REMEDY[kit.ruler]
  const not = new Set([...R.colors, ...MAITRI[kit.ruler].friends.flatMap((f) => REMEDY[f].colors), R.metal])
  const set = new Set(kit.avoidPlanets.flatMap((p) => REMEDY[p].colors).filter((c) => !not.has(c)))
  enemyCache.set(kit.slug, set)
  return set
}

// ── Today's luck ────────────────────────────────────────────────────────────
// Chaldean order; the hora after a planet's hora belongs to the next one in this list.
export const HORA_ORDER = ['Saturn', 'Jupiter', 'Mars', 'Sun', 'Venus', 'Mercury', 'Moon']
// Rahu Kaal for a 06:00–18:00 day, by weekday (Sunday first), in minutes from midnight.
export const RAHU_KAAL_APPROX = [[990, 1080], [450, 540], [900, 990], [720, 810], [810, 900], [630, 720], [540, 630]]

const DAY = 86400000
const EPOCH = Date.UTC(2000, 0, 1)
/** Whole days from 2000-01-01 to a YYYY-MM-DD key (calendar arithmetic, no time zone). */
export function dayNumber(key) {
  const [y, m, d] = key.split('-').map(Number)
  return Math.round((Date.UTC(y, m - 1, d) - EPOCH) / DAY)
}
export const weekdayOfKey = (key) => { const [y, m, d] = key.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d)).getUTCDay() }
const hhmm = (min) => `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`

/**
 * Today's lucky colour (a colour key), number, best hour and go-slow time for a sign.
 * Same on the server and the client for the same date key. Times are approximate
 * (a 06:00 sunrise); the Panchang page has exact ones for a city.
 */
export function dayLuck(slug, key) {
  const kit = signKit(slug)
  if (!kit) return null
  const dow = weekdayOfKey(key)
  const d = dayNumber(key)
  const wc = WEEKDAY_COLORS[dow]
  // Never a colour of an avoided planet, even one past the three the page lists (rule 2).
  const enemy = enemyColors(kit)
  const color = wc.find((c) => kit.best.colors.includes(c)) || wc.find((c) => !enemy.has(c)) || kit.best.colors[d % kit.best.colors.length]
  const nums = kit.best.numbers
  const number = nums[(d + kit.index) % nums.length]
  const [rs, re] = RAHU_KAAL_APPROX[dow]
  const start = HORA_ORDER.indexOf(WEEKDAY_LORD[dow])
  const horas = Array.from({ length: 12 }, (_, k) => ({ lord: HORA_ORDER[(start + k) % 7], from: 360 + k * 60 }))
  const clear = (h) => h.from + 60 <= rs || h.from >= re
  const hora = horas.find((h) => h.lord === kit.ruler && clear(h))
    || horas.find((h) => MAITRI[kit.ruler].friends.includes(h.lord) && clear(h))
  return {
    key, dow, color, number,
    hour: hora ? { start: hhmm(hora.from), end: hhmm(hora.from + 60), lord: hora.lord } : null,
    rahu: { start: hhmm(rs), end: hhmm(re) },
  }
}

// ── Tags for the do's and don'ts guard (lib/kit/compose.js) ─────────────────
export const TAGS = ['start', 'money-out', 'money-in', 'sign', 'travel', 'talk', 'confront', 'rest', 'effort', 'social', 'solitude',
  'romance', 'family', 'food', 'screen', 'routine', 'spiritual', 'home', 'health-move']
// A "do" with one tag of a pair conflicts with another "do" carrying the other.
export const OPPOSE = [['social', 'solitude'], ['rest', 'effort'], ['money-in', 'money-out']]

// Tags of the existing cosmic.moonDo / cosmic.moonDont items, by house and index (not by text).
// A tag names the activity itself: a "don't" tagged money-out means "avoid spending",
// so no "do" that day may suggest spending. Advice about manner ("calmly", "read the
// fine print") carries no tag, because it does not forbid the activity.
export const MOON_TAGS = {
  1:  { do: [['start'], []],                        dont: [['confront'], []] },
  2:  { do: [['money-in'], ['family', 'food']],     dont: [['confront'], ['money-out']] },
  3:  { do: [['talk'], ['travel', 'family']],       dont: [['travel'], ['confront']] },
  4:  { do: [['home'], ['family']],                 dont: [[], ['sign', 'money-out']] },
  5:  { do: [[], ['family']],                       dont: [['money-out'], []] },
  6:  { do: [['routine'], ['talk']],                dont: [['money-out'], ['confront']] },
  7:  { do: [['sign', 'social'], ['romance']],      dont: [['confront'], []] },
  8:  { do: [['spiritual'], ['routine']],           dont: [['start', 'money-out'], ['confront', 'travel']] },
  9:  { do: [['family', 'spiritual'], ['spiritual']], dont: [[], []] },
  10: { do: [['effort'], ['talk']],                 dont: [[], ['confront']] },
  11: { do: [['social'], ['talk']],                 dont: [[], []] },
  12: { do: [['rest'], ['spiritual']],              dont: [['money-out'], ['screen', 'solitude']] },
}
