// Best and most challenging matches of a sign, ranked by the compatibility checker's
// matrix (lib/compat.js) with the Vedic sign-distance harmony as tie-break and reason.
// Kept apart from rules.js so pages that only need today's luck (home, horoscope) do
// not ship the 144-pair matrix.
import { SIGNS, elementOf, harmonyRaw, harmony } from '@/lib/cosmic/data'
import { matchFor } from '@/lib/compat'

const matchCache = new Map()

/**
 * Best 3 and most challenging 3 matches for a sign, plus the top 4 (the old
 * zodiacData `compatibility` list). Each row: { slug, score (the checker's %), aspect (0..6), elements: [a, b], harmony }.
 */
export function signMatches(slug) {
  if (matchCache.has(slug)) return matchCache.get(slug)
  const i = SIGNS.indexOf(slug)
  if (i < 0) return null
  const rows = SIGNS.map((b, j) => {
    const h = harmonyRaw(slug, b)
    return { slug: b, j, score: matchFor(slug, b).score, aspect: h.aspect, raw: h.raw, harmony: harmony(slug, b).score, elements: [elementOf(i), elementOf(j)] }
  }).filter((r) => r.slug !== slug)
  const best = [...rows].sort((x, y) => y.score - x.score || y.raw - x.raw || x.j - y.j)
  const hard = [...rows].sort((x, y) => x.score - y.score || x.raw - y.raw || x.j - y.j)
  const clean = ({ j, raw, ...r }) => r
  const out = { best: best.slice(0, 3).map(clean), hard: hard.slice(0, 3).map(clean), top4: best.slice(0, 4).map((r) => r.slug) }
  matchCache.set(slug, out)
  return out
}

