// "Did you mean …?" for the 404 page (components/lost/LostPage.js).
// Given the path that matched nothing, find the one sign or page it most likely
// meant: a misspelt sign (/signs/leeo, /lio, /sagitarius, /aeris), another name
// for it (/scorpion, /kumbh, /crab, /hi/सिंह, /bn/কুম্ভ), its symbol (/♌), a sign
// glued to other words (/LEO2026, /scorpiohoroscope) or a misspelt page (/horoscop).
// Pure and dependency-free, so it can be tested on its own (no '@/' imports).
//
// Deliberately cautious: a wrong guess is worse than none, so short or common
// words only count when spelt exactly, and a tie between two signs gives nothing.
// `exact` says the path spelt a name correctly ("Looking for Leo?") rather than
// a near miss ("Did you mean Leo?").

import { SIGN_SLUGS } from './signSlugs.js'

// Other names each sign goes by, in zodiac order (Aries first). The English name
// itself is the slug. Symbol words, romanised Vedic names in their usual
// spellings, and the Devanagari and Bengali names the hi/bn pages use, plus common variants.
const SIGN_NAMES = [
  ['ram', 'mesha', 'mesh', 'मेष', 'মেষ'],
  ['bull', 'vrishabh', 'vrishabha', 'vrushabh', 'vrishabham', 'vrish', 'brisha', 'वृषभ', 'वृष', 'বৃষ', 'বৃষভ'],
  ['twins', 'mithun', 'mithuna', 'मिथुन', 'মিথুন'],
  ['crab', 'karka', 'karkat', 'karkata', 'kark', 'कर्क', 'কর্কট', 'কর্কটক'],
  ['lion', 'simha', 'singh', 'sinha', 'simh', 'sinh', 'सिंह', 'সিংহ'],
  ['maiden', 'kanya', 'कन्या', 'কন্যা'],
  ['scales', 'tula', 'तुला', 'তুলা'],
  ['scorpion', 'vrishchik', 'vrishchika', 'vrischik', 'vrushchik', 'brischik', 'वृश्चिक', 'বৃশ্চিক'],
  ['archer', 'dhanu', 'dhanus', 'dhanur', 'धनु', 'ধনু'],
  ['goat', 'seagoat', 'makar', 'makara', 'मकर', 'মকর'],
  ['waterbearer', 'kumbh', 'kumbha', 'kumbho', 'कुंभ', 'कुम्भ', 'কুম্ভ'],
  ['fish', 'fishes', 'meen', 'meena', 'मीन', 'মীন'],
]
const SYMBOLS = Array.from('♈♉♊♋♌♍♎♏♐♑♒♓')

// The app's main pages and other names for them. Not /about, /privacy or /terms:
// /about-us and the like are usually someone else's site map, not a typo here.
const PAGES = {
  horoscope: ['horoscope', 'horoscopes', 'rashifal', 'rashiphal', 'राशिफल', 'রাশিফল'],
  today: ['today'],
  signs: ['signs', 'zodiac', 'rashi', 'राशि', 'রাশি'],
  compatibility: ['compatibility', 'compatible', 'milan', 'मिलान', 'মিলন'],
  kundli: ['kundli', 'kundali', 'kundly', 'कुंडली', 'কুণ্ডলী', 'কুষ্ঠি'],
  panchang: ['panchang', 'panchangam', 'panjika', 'पंचांग', 'পঞ্জিকা'],
  eclipse: ['eclipse', 'eclipses', 'grahan', 'ग्रहण', 'গ্রহণ'],
  family: ['family'],
  explore: ['explore'],
}

// Real words a fuzzy match would otherwise turn into a sign or page.
const NOT_TYPOS = new Set([
  'cancel', 'maker', 'tours', 'family-tree', 'expose', 'lead', 'led', 'lee', 'leg', 'lea', 'lie', 'sign', 'signup', 'design',
  'karma', 'library', 'libraries', 'librarian', 'liberal', 'careers', 'menu', 'main', 'moon', 'mars', 'venus', 'tarot',
  'mine', 'mint', 'mind', 'meet', 'mess', 'tool', 'tuna', 'goal', 'gold', 'bulk', 'full', 'film', 'fist', 'list', 'line', 'link', 'kenya',
])

const LATIN = /^[a-z]+$/
// Romanised names this short (and the symbol words) are ordinary-looking words; only an exact spelling counts.
const EXACT_ONLY = new Set(['mesh', 'kark', 'tula', 'meen', 'simh', 'sinh', 'vrish', 'crab', 'lion', 'milan', 'rashi', 'ram', 'bull', 'goat', 'fish', 'fishes', 'scales', 'maiden', 'twins'])
// English sign names long enough to spot inside a longer word (/aquariusman, /scorpiohoroscope).
const GLUED = SIGN_SLUGS.filter((s) => s.length >= 5)

// Indic spellings vary in nasal marks, viramas, nuktas and long/short vowels
// (कुंभ / कुम्भ, सिंह / सिंघ, মীন / মিন); compare a skeleton without them.
const INDIC_DROP = /[\u0901\u0902\u0903\u093c\u094d\u0981\u0982\u0983\u09bc\u09cd\u200c\u200d]/g
const INDIC_FOLD = { 'ी': 'ि', 'ू': 'ु', 'ई': 'इ', 'ऊ': 'उ', 'ৗ': 'ী', 'ী': 'ি', 'ূ': 'ু', 'ঈ': 'ই', 'ঊ': 'উ' }

/** Lower case, no accents; Indic words reduced to their skeleton. */
function norm(s) {
  const out = s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').normalize('NFC').toLowerCase()
  if (!/[\u0900-\u09ff]/.test(out)) return out
  return Array.from(out.replace(INDIC_DROP, ''), (c) => INDIC_FOLD[c] || c).join('')
}

const sorted = (s) => Array.from(s).sort().join('')

function entries() {
  const out = []
  SIGN_SLUGS.forEach((slug, i) => {
    for (const name of [slug, ...SIGN_NAMES[i]]) out.push({ kind: 'sign', key: slug, name: norm(name) })
  })
  for (const [key, names] of Object.entries(PAGES)) for (const name of names) out.push({ kind: 'page', key, name: norm(name) })
  for (const e of out) e.sorted = sorted(e.name)
  return out
}

// Optimal string alignment distance over code points (a swap counts as one edit).
function distance(a, b) {
  const s = Array.from(a), t = Array.from(b)
  const d = Array.from({ length: s.length + 1 }, (_, i) => [i, ...Array(t.length).fill(0)])
  for (let j = 1; j <= t.length; j++) d[0][j] = j
  for (let i = 1; i <= s.length; i++) {
    for (let j = 1; j <= t.length; j++) {
      const cost = s[i - 1] === t[j - 1] ? 0 : 1
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost)
      if (i > 1 && j > 1 && s[i - 1] === t[j - 2] && s[i - 2] === t[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1)
    }
  }
  return d[s.length][t.length]
}

/** Edits allowed between a word in the path and a known name, or -1 for none. */
function allowed(token, name) {
  const L = Array.from(name).length
  const T = Array.from(token).length
  if (Math.abs(L - T) > 3) return -1
  if (!LATIN.test(name)) {
    // Devanagari / Bengali: one slip (a wrong letter, a missing vowel sign), same first letter.
    return L >= 3 && Array.from(token)[0] === Array.from(name)[0] ? 1 : -1
  }
  if (!LATIN.test(token) || T < 3 || EXACT_ONLY.has(name)) return -1
  if (L === 3) return T <= 4 && token[0] === name[0] ? 1 : -1 // leo: lio, leeo, loe
  if (L <= 5) return token[0] === name[0] || L === 5 ? 1 : -1
  if (L >= 10) return 3
  return 2
}

function score(token, entry) {
  if (token === entry.name) return 0
  const max = allowed(token, entry.name)
  if (max < 1) return Infinity
  const dist = distance(token, entry.name)
  // The right letters in a jumbled order, same first letter: "aeris" is Aries.
  if (dist > max && Array.from(token).length >= 4 && token[0] === entry.name[0] && sorted(token) === entry.sorted) return max
  if (dist > max) return Infinity
  // Two edits or more: the start has to agree, so "tours" is not "taurus".
  if (dist >= 2 && token.slice(0, 2) !== entry.name.slice(0, 2)) return Infinity
  return dist
}

let ENTRIES

/**
 * @param {string} path  the request path, as sent (percent-encoded), with or without a language prefix
 * @param {string[]} locales  language prefixes to ignore
 * @returns {{ kind: 'sign' | 'page', key: string, exact: boolean } | null}
 */
export function lostHint(path, locales = []) {
  if (!path || typeof path !== 'string' || path.length > 300) return null
  let decoded
  try { decoded = decodeURIComponent(path) } catch { decoded = path }

  // A sign's own symbol (/♌, /signs/♏) is as exact as its name.
  const symbols = new Set(Array.from(decoded).filter((c) => SYMBOLS.includes(c)))
  if (symbols.size === 1) return { kind: 'sign', key: SIGN_SLUGS[SYMBOLS.indexOf([...symbols][0])], exact: true }

  const segments = norm(decoded).split('/').filter(Boolean)
  if (segments.length && locales.includes(segments[0])) segments.shift()
  if (!segments.length || segments.length > 4) return null

  // Whole segments first (kumbh-rashi as a whole), then their words (leo-horoscope → leo).
  const tokens = []
  for (const seg of segments) {
    // In the app an unprefixed dotted path (/virgo.html) never reaches the
    // middleware (its matcher skips /….…), so it arrives with no path and gets no
    // guess; the suffix matters for /hi/… and /bn/… (always matched) and direct callers.
    const clean = seg.replace(/\.(html?|php|aspx?)$/, '')
    if (NOT_TYPOS.has(clean)) continue
    const words = clean.split(/[^\p{L}\p{M}]+/u).filter((w) => w && !NOT_TYPOS.has(w))
    const joined = words.join('')
    for (const w of new Set([joined, ...words, joined.replace(/(rashi|rasi|horoscope|sign)$/, '')])) {
      if (w && !NOT_TYPOS.has(w)) tokens.push(w)
    }
  }

  ENTRIES ||= entries()
  const best = { sign: new Map(), page: new Map() }
  const note = (kind, key, s) => { const m = best[kind]; if (!m.has(key) || s < m.get(key)) m.set(key, s) }
  for (const token of tokens) {
    for (const e of ENTRIES) {
      const s = score(token, e)
      if (s !== Infinity) note(e.kind, e.key, s)
    }
    // A sign name glued to other words: "aquariusman", "scorpiohoroscope".
    for (const slug of GLUED) if (token.length > slug.length && token.startsWith(slug)) note('sign', slug, 0)
  }
  // A sign beats a page (/signs/leeo is about Leo); a tie between two keys is no answer.
  for (const kind of ['sign', 'page']) {
    const ranked = [...best[kind]].sort((a, b) => a[1] - b[1])
    if (!ranked.length) continue
    if (ranked.length > 1 && ranked[1][1] === ranked[0][1]) return null
    return { kind, key: ranked[0][0], exact: ranked[0][1] === 0 }
  }
  return null
}
