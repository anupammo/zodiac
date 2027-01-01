import { signRanges, getSignBySlug } from './signs'
import { SIGN_SLUGS } from './signSlugs'
import { meanAyanamsaAt } from './astro/ayanamsa'

const toValue = ([month, day]) => month * 100 + day

function inRange(value, [start, end]) {
  const s = toValue(start)
  const e = toValue(end)
  // Ranges that cross New Year (e.g. Capricorn, Dec 22 – Jan 19) wrap around.
  return s <= e ? value >= s && value <= e : value >= s || value <= e
}

const RAD = Math.PI / 180
/**
 * The sidereal (Lahiri) Sun sign at noon IST on a calendar date: the low-precision solar
 * series (about 0.01 deg, 1800-2200, mean equinox) less lib/astro's mean Lahiri ayanamsa, so
 * a birth on a Sankranti day gets that year's answer (the day moves between years; fixed
 * ranges miss it for about one year in three). Matches the Swiss Ephemeris on all but 7 days
 * of 1900-2100 (an ingress within minutes of noon). Light: no ephemeris in the client bundle.
 */
export function siderealSunSlug(y, m, d) {
  const at = new Date(0)
  at.setUTCFullYear(y, m - 1, d) // not Date.UTC: that maps years 0-99 to 1900-1999
  const ms = at.getTime() + 6.5 * 3600e3 // 12:00 IST
  const days = ms / 864e5 - 10957.5
  const g = 357.529 + 0.98560028 * days
  const sun = 280.459 + 0.98564736 * days + 1.915 * Math.sin(g * RAD) + 0.02 * Math.sin(2 * g * RAD)
  const lon = (((sun - meanAyanamsaAt(ms)) % 360) + 360) % 360
  return SIGN_SLUGS[Math.floor(lon / 30)]
}

export function getZodiacSign(dateString, type = 'tropical') {
  if (!dateString) return null
  // Parse YYYY-MM-DD as calendar parts. `new Date('YYYY-MM-DD')` is UTC midnight,
  // which shifts to the previous day for users west of UTC (wrong sign on cusp dates).
  const m = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(String(dateString))
  let month, day, year
  if (m) {
    year = Number(m[1])
    month = Number(m[2])
    day = Number(m[3])
  } else {
    const date = new Date(dateString)
    if (isNaN(date.getTime())) return null
    month = date.getMonth() + 1
    day = date.getDate()
  }
  if (month < 1 || month > 12 || day < 1 || day > 31) return null

  const value = month * 100 + day
  const system = type === 'sidereal' ? 'sidereal' : 'tropical'
  if (system === 'sidereal' && year >= 1800 && year <= 2200) return siderealSunSlug(year, month, day)
  const match = signRanges.find((r) => inRange(value, r[system]))
  return match ? match.slug : null
}

/**
 * The sign "Remember my sign" saves for a birth date: the tropical (Western) sun sign, whichever
 * system the answer was shown in. The saved sign (lib/mySign.js) drives the daily horoscope, the
 * sign pill and the reminders, which are all Western; a rashi is a different sign for most dates.
 */
export function signToRemember(dateString) {
  return getZodiacSign(dateString, 'tropical')
}

/** The sun sign (facts and name, lib/signs.js) of a family profile, or null without a birth date. */
export function memberSign(member, locale) {
  const slug = getZodiacSign(member.dob, member.system || 'tropical')
  return slug ? getSignBySlug(slug, locale) : null
}
