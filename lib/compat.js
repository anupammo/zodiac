// Sun-sign compatibility: the percentages people see on /compatibility. The one
// source for pair scores on every page (the checker, invite matches, sign pages'
// best and most challenging matches, and zodiacData's `compatibility` list via
// lib/kit/rules.js). Light: no React, no astronomy.

export const compatibilityMatrix = {
  aries:       { aries: 55, taurus: 45, gemini: 85, cancer: 50, leo: 95, virgo: 55, libra: 70, scorpio: 65, sagittarius: 90, capricorn: 50, aquarius: 80, pisces: 65 },
  taurus:      { aries: 45, taurus: 75, gemini: 55, cancer: 90, leo: 60, virgo: 95, libra: 70, scorpio: 80, sagittarius: 50, capricorn: 95, aquarius: 55, pisces: 85 },
  gemini:      { aries: 85, taurus: 55, gemini: 65, cancer: 55, leo: 85, virgo: 60, libra: 95, scorpio: 55, sagittarius: 80, capricorn: 55, aquarius: 90, pisces: 60 },
  cancer:      { aries: 50, taurus: 90, gemini: 55, cancer: 70, leo: 65, virgo: 80, libra: 55, scorpio: 95, sagittarius: 50, capricorn: 80, aquarius: 50, pisces: 95 },
  leo:         { aries: 95, taurus: 60, gemini: 85, cancer: 65, leo: 65, virgo: 60, libra: 85, scorpio: 65, sagittarius: 95, capricorn: 55, aquarius: 75, pisces: 65 },
  virgo:       { aries: 55, taurus: 95, gemini: 60, cancer: 80, leo: 60, virgo: 70, libra: 60, scorpio: 85, sagittarius: 55, capricorn: 90, aquarius: 60, pisces: 75 },
  libra:       { aries: 70, taurus: 70, gemini: 95, cancer: 55, leo: 85, virgo: 60, libra: 65, scorpio: 65, sagittarius: 85, capricorn: 60, aquarius: 95, pisces: 70 },
  scorpio:     { aries: 65, taurus: 80, gemini: 55, cancer: 95, leo: 65, virgo: 85, libra: 65, scorpio: 75, sagittarius: 60, capricorn: 90, aquarius: 55, pisces: 95 },
  sagittarius: { aries: 90, taurus: 50, gemini: 80, cancer: 50, leo: 95, virgo: 55, libra: 85, scorpio: 60, sagittarius: 70, capricorn: 55, aquarius: 90, pisces: 65 },
  capricorn:   { aries: 50, taurus: 95, gemini: 55, cancer: 80, leo: 55, virgo: 90, libra: 60, scorpio: 90, sagittarius: 55, capricorn: 70, aquarius: 65, pisces: 80 },
  aquarius:    { aries: 80, taurus: 55, gemini: 90, cancer: 50, leo: 75, virgo: 60, libra: 95, scorpio: 55, sagittarius: 90, capricorn: 65, aquarius: 70, pisces: 65 },
  pisces:      { aries: 65, taurus: 85, gemini: 60, cancer: 95, leo: 65, virgo: 75, libra: 70, scorpio: 95, sagittarius: 65, capricorn: 80, aquarius: 65, pisces: 75 },
}

export function subscoresFor(score, a, b) {
  const key = [a, b].sort().join('|')
  let h = 0
  for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) >>> 0
  const offset = (n) => ((h >>> n) % 11) - 5 // -5…+5
  const clamp = (v) => Math.max(0, Math.min(100, v))
  return { love: clamp(score + offset(0)), friendship: clamp(score + offset(4)), work: clamp(score + offset(8)) }
}

export function getCompatibilityLabel(score) {
  if (score >= 90) return { labelKey: 'soulmates', color: '#d4af37' }
  if (score >= 80) return { labelKey: 'excellent', color: '#2ecc71' }
  if (score >= 70) return { labelKey: 'veryGood', color: '#3498db' }
  if (score >= 60) return { labelKey: 'good', color: '#9b59b6' }
  if (score >= 50) return { labelKey: 'moderate', color: '#e67e22' }
  return { labelKey: 'challenging', color: '#e74c3c' }
}

/** Score, label colour and sub-scores for a pair of sign slugs (same in either order). */
export function matchFor(a, b) {
  const score = compatibilityMatrix[a]?.[b] ?? 65
  return { score, ...getCompatibilityLabel(score), subscores: subscoresFor(score, a, b) }
}

