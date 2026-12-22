// Tropical longitudes of the Sun and Moon at an instant, from the same
// low-precision series as the home wheel (components/WheelSky.js, skyAt), so the
// 404 page's "sky right now" names the same signs as the wheel even an hour
// either side of a Moon ingress. An instant has no time zone: the server and an
// India-time visitor's phone agree on the signs at the same moment.
// TODO: once the hero wheel work lands, have components/WheelSky.js import skyAt
// from here instead of keeping its own copy, so the series has a single source.
import { RAD, n360 } from './wheelGeometry.js'

/** @returns {{ sun: number, moon: number, now: number }} degrees, 0 = 0° Aries */
export function skyAt(ms) {
  const d = ms / 864e5 - 10957.5
  const T = d / 36525
  const s = (a) => Math.sin(a * RAD)
  const g = 357.529 + 0.98560028 * d
  const sun = n360(280.459 + 0.98564736 * d + 1.915 * s(g) + 0.02 * s(2 * g))
  const moon = n360(218.316 + 481267.8813 * T
    + 6.289 * s(134.963 + 477198.8676 * T) - 1.274 * s(259.183 - 413335.3554 * T)
    + 0.658 * s(235.7 + 890534.2234 * T) + 0.214 * s(269.926 + 954397.7353 * T)
    - 0.186 * s(357.529 + 35999.0503 * T) - 0.114 * s(186.5 + 966404 * T))
  return { sun, moon, now: ms }
}
