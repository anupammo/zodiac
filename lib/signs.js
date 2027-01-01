// Sign facts that every screen can use: symbol, element, planet, date ranges and the
// sign's name in each language. Light enough for any client bundle; the full sign texts
// (traits, descriptions, love, career, health) are in lib/zodiacData.js, for server
// components. Client components that need traits get them as props from their page.
// Date ranges below are the dates shown on pages and the zodiac finder's tropical answer
// (lib/zodiacLogic.js). Sidereal ranges are the usual Sankranti days (the Sun's sidereal
// sign at noon IST, most common day over 1950-2025); the finder computes the sidereal sign
// of a full birth date itself, because the Sankranti moves by a day between years.
import { intlLocale } from '@/i18n/routing'
import { SIGN_SLUGS } from '@/lib/signSlugs'

export const defaultLocale = 'en'

// Lucky numbers and best matches are not kept here: they come from the one rule set in
// lib/kit (rules.js signKit, matches.js signMatches), so every page shows the same answer
// and the client bundles that use this file stay light. `color` is the page's theme
// accent only, never a "lucky colour" (that is the kit's job).
export const base = {
  aries:       { symbol: '♈', emoji: '🐏', element: 'Fire',  planet: 'Mars',    quality: 'Cardinal', color: '#FF4500', tropical: [[3, 21], [4, 19]],  sidereal: [[4, 14], [5, 14]] },
  taurus:      { symbol: '♉', emoji: '🐂', element: 'Earth', planet: 'Venus',   quality: 'Fixed',    color: '#228B22', tropical: [[4, 20], [5, 20]],  sidereal: [[5, 15], [6, 14]] },
  gemini:      { symbol: '♊', emoji: '👯', element: 'Air',   planet: 'Mercury', quality: 'Mutable',  color: '#FFD700', tropical: [[5, 21], [6, 20]],  sidereal: [[6, 15], [7, 16]] },
  cancer:      { symbol: '♋', emoji: '🦀', element: 'Water', planet: 'Moon',    quality: 'Cardinal', color: '#C0C0C0', tropical: [[6, 21], [7, 22]],  sidereal: [[7, 17], [8, 16]] },
  leo:         { symbol: '♌', emoji: '🦁', element: 'Fire',  planet: 'Sun',     quality: 'Fixed',    color: '#FF8C00', tropical: [[7, 23], [8, 22]],  sidereal: [[8, 17], [9, 16]] },
  virgo:       { symbol: '♍', emoji: '👧', element: 'Earth', planet: 'Mercury', quality: 'Mutable',  color: '#808000', tropical: [[8, 23], [9, 22]],  sidereal: [[9, 17], [10, 16]] },
  libra:       { symbol: '♎', emoji: '⚖️', element: 'Air',   planet: 'Venus',   quality: 'Cardinal', color: '#FFB6C1', tropical: [[9, 23], [10, 22]], sidereal: [[10, 17], [11, 15]] },
  scorpio:     { symbol: '♏', emoji: '🦂', element: 'Water', planet: 'Pluto',   quality: 'Fixed',    color: '#8B0000', tropical: [[10, 23], [11, 21]], sidereal: [[11, 16], [12, 15]] },
  sagittarius: { symbol: '♐', emoji: '🏹', element: 'Fire',  planet: 'Jupiter', quality: 'Mutable',  color: '#9400D3', tropical: [[11, 22], [12, 21]], sidereal: [[12, 16], [1, 13]] },
  capricorn:   { symbol: '♑', emoji: '🐐', element: 'Earth', planet: 'Saturn',  quality: 'Cardinal', color: '#556B2F', tropical: [[12, 22], [1, 19]], sidereal: [[1, 14], [2, 12]] },
  aquarius:    { symbol: '♒', emoji: '🏺', element: 'Air',   planet: 'Uranus',  quality: 'Fixed',    color: '#00CED1', tropical: [[1, 20], [2, 18]],  sidereal: [[2, 13], [3, 14]] },
  pisces:      { symbol: '♓', emoji: '🐟', element: 'Water', planet: 'Neptune', quality: 'Mutable',  color: '#008080', tropical: [[2, 19], [3, 20]],  sidereal: [[3, 15], [4, 13]] },
}

// The middleware tells real sign pages from 404s with lib/signSlugs.js; fail the
// build if the two lists ever differ.
if (Object.keys(base).join() !== SIGN_SLUGS.join()) {
  throw new Error('lib/signs.js `base` and lib/signSlugs.js must list the same signs in the same order')
}

export const signRanges = Object.entries(base).map(([slug, s]) => ({ slug, tropical: s.tropical, sidereal: s.sidereal }))

function formatMonthDay([month, day], locale) {
  // Fixed non-leap year in UTC so formatting is identical on server and client.
  return new Intl.DateTimeFormat(intlLocale(locale), { month: 'long', day: 'numeric', timeZone: 'UTC' })
    .format(new Date(Date.UTC(2001, month - 1, day)))
}

export function formatRange([start, end], locale = defaultLocale) {
  return `${formatMonthDay(start, locale)} – ${formatMonthDay(end, locale)}`
}

// Sign names per language: the only translated sign text the browser needs on most
// screens. The rest (traits, descriptions) stays in content/signs/<locale>.json, read by
// lib/zodiacData.js on the server; tests/unit/signs.test.mjs checks these match it.
const NAMES = {
  en: { aries: 'Aries', taurus: 'Taurus', gemini: 'Gemini', cancer: 'Cancer', leo: 'Leo', virgo: 'Virgo', libra: 'Libra', scorpio: 'Scorpio', sagittarius: 'Sagittarius', capricorn: 'Capricorn', aquarius: 'Aquarius', pisces: 'Pisces' },
  hi: { aries: 'मेष', taurus: 'वृषभ', gemini: 'मिथुन', cancer: 'कर्क', leo: 'सिंह', virgo: 'कन्या', libra: 'तुला', scorpio: 'वृश्चिक', sagittarius: 'धनु', capricorn: 'मकर', aquarius: 'कुंभ', pisces: 'मीन' },
  bn: { aries: 'মেষ', taurus: 'বৃষ', gemini: 'মিথুন', cancer: 'কর্কট', leo: 'সিংহ', virgo: 'কন্যা', libra: 'তুলা', scorpio: 'বৃশ্চিক', sagittarius: 'ধনু', capricorn: 'মকর', aquarius: 'কুম্ভ', pisces: 'মীন' },
}

/** A sign's facts and name (no long texts): { slug, symbol, emoji, element, planet, quality, color, tropical, sidereal, name, image, dates }. */
export function signFacts(slug, locale = defaultLocale) {
  const b = base[slug]
  if (!b) return null
  return {
    slug,
    ...b,
    name: (NAMES[locale] || NAMES[defaultLocale])[slug],
    image: `/signs/${slug}-b.webp`,
    dates: { tropical: formatRange(b.tropical, locale), sidereal: formatRange(b.sidereal, locale) },
  }
}

export const getAllSlugs = () => Object.keys(base)
export const getSignBySlug = signFacts
export const getAllSigns = (locale = defaultLocale) => getAllSlugs().map((slug) => signFacts(slug, locale))
