// "Living sky" hero wheel: the 12 signs on the ecliptic (Aries at 9 o'clock,
// counter-clockwise, as on a chart) set in an engraved gold bezel, with where
// the Sun and Moon are right now.
//
// Server component: every static part (bezel, scale, band, glyphs, links) is
// rendered here, so none of it ships as JS. Only today's Sun/Moon markers and
// the centre read-out are client islands (components/WheelSky.js).
// Glyphs are stroked paths, never text, so no OS can swap in colour emoji,
// and nothing that carries a glyph ever rotates.
import { Link } from '@/i18n/navigation'
import { WheelMarks, WheelCentre } from './WheelSky'
import { C, R, f, pt } from '@/lib/wheelGeometry'

// 20x20 stroke glyphs centred on 0,0, Aries first.
const GLYPHS = [
  'M-8.5-1.5C-10-5-8-9-5-9C-1.5-9 0-6 0-2.5V9M8.5-1.5C10-5 8-9 5-9C1.5-9 0-6 0-2.5',
  'M-8.5-9C-8-4.5-4.5-2 0-2S8-4.5 8.5-9M5.5 3.5A5.5 5.5 0 1 1-5.5 3.5A5.5 5.5 0 1 1 5.5 3.5',
  'M-8-8.5C-3-6.5 3-6.5 8-8.5M-8 8.5C-3 6.5 3 6.5 8 8.5M-3.5-7.2V7.2M3.5-7.2V7.2',
  'M-2-3.5A2.8 2.8 0 1 1-7.6-3.5A2.8 2.8 0 1 1-2-3.5M-4.8-6.3C0-9 6.5-7.5 9-3M2 3.5A2.8 2.8 0 1 1 7.6 3.5A2.8 2.8 0 1 1 2 3.5M4.8 6.3C0 9-6.5 7.5-9 3',
  'M-2.2 4A3.3 3.3 0 1 1-8.8 4A3.3 3.3 0 1 1-2.2 4M-2.2 4C-2.2-1-5-4-2.5-7.5C0-10.5 6-9.5 5.5-4.5C5.2-1.5 2.5 1.5 2.8 5C3 8 6 9 8.5 7',
  'M-9-6C-7.5-7.5-6.5-6.5-6.5-5V7M-6.5-3.5C-6.5-8-1.5-8-1.5-3.5V7M-1.5-3.5C-1.5-8 3.5-8 3.5-3.5V5.5C3.5 8.5 6 9.5 8 8M3.5 2C5-1 9-.5 8.5 3C8 6 4.5 8 1 9',
  'M-9 7H9M-9 2.5H-4C-6.5 0-6-7.5 0-7.5S6.5 0 4 2.5H9',
  'M-9.5-6C-8-7.5-7-6.5-7-5V6.5M-7-3.5C-7-8-2.5-8-2.5-3.5V6.5M-2.5-3.5C-2.5-8 2-8 2-3.5V4.5C2 7.5 4 8.5 7.5 7M5 4.5L8 7 5 9.5',
  'M-8 8L8-8M1.5-8H8V-1.5M-5.5-2.5L2.5 5.5',
  'M-9.5-7C-7.5-7.5-6-6-6-4V4M-6-3C-6-8.5.5-8.5.5-3V5C.5 8.5 3 9.5 5.5 8.5C8.5 7 8.5 2.5 5.5 1.5C3 1 1 3 .5 5C0 7.5-1.5 9.5-4 9.5',
  'M-9-2L-5.5-5.5-2-2 1.5-5.5 5-2 8.5-5.5M-9 5L-5.5 1.5-2 5 1.5 1.5 5 5 8.5 1.5',
  'M-7-9C-2-5.5-2 5.5-7 9M7-9C2-5.5 2 5.5 7 9M-5 0H5',
]

function sector(i) {
  const a = i * 30, b = a + 30
  const [x0, y0] = pt(a, R.band1), [x1, y1] = pt(b, R.band1)
  const [x2, y2] = pt(b, R.band0), [x3, y3] = pt(a, R.band0)
  return `M${x0} ${y0}A${R.band1} ${R.band1} 0 0 0 ${x1} ${y1}L${x2} ${y2}A${R.band0} ${R.band0} 0 0 1 ${x3} ${y3}Z`
}

const BOUNDARIES = Array.from({ length: 12 }, (_, i) => {
  const [x0, y0] = pt(i * 30, R.band0), [x1, y1] = pt(i * 30, R.band1)
  return `M${x0} ${y0}L${x1} ${y1}`
}).join('')

// Evenly spaced radial ticks drawn as one dashed circle: 360 marks in one element.
// Ticks fall on whole degrees from 3 o'clock, so they line up with the sign cusps.
function Ticks({ every, r0, r1, w, opacity, className }) {
  const r = (r0 + r1) / 2
  const n = 360 / every
  const dash = f((w / (2 * Math.PI * r)) * n) // tick width in pathLength units
  return (
    <circle className={className} cx={C} cy={C} r={r} fill="none" stroke="#e6c766" strokeOpacity={opacity} strokeWidth={r1 - r0}
      pathLength={n} strokeDasharray={`${dash} ${f(1 - dash)}`} strokeDashoffset={f(dash / 2)} />
  )
}

/**
 * @param {{ locale: string,
 *   signs: { slug: string, name: string, dates: string, element: string }[],
 *   sunIn: string[], moonIn: string[],
 *   labels: { sky: string, wheel: string, sunHere: string, moonHere: string, explore: string,
 *     sun: string, moon: string, hint: string, system: string, elements: Record<string, string> } }} props
 *   arrays are in zodiac order (Aries first)
 */
export default function ZodiacWheel({ locale, signs, sunIn, moonIn, labels }) {
  return (
    <div className="zw">
      <div className="zw-breath" aria-hidden="true" />
      <svg viewBox="0 0 480 480" className="zw-svg" role="group" aria-label={labels.wheel}>
        <defs>
          <radialGradient id="zw-halo">
            <stop offset="0.45" stopColor="#6c3fc5" stopOpacity="0.26" />
            <stop offset="1" stopColor="#6c3fc5" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="zw-core" cx="0.5" cy="0.4" r="0.62">
            <stop offset="0" stopColor="#2c1366" stopOpacity="0.7" />
            <stop offset="0.7" stopColor="#170640" stopOpacity="0.92" />
            <stop offset="1" stopColor="#10032c" />
          </radialGradient>
          <linearGradient id="zw-gold" gradientUnits="userSpaceOnUse" x1="40" y1="40" x2="440" y2="440">
            <stop offset="0" stopColor="#f7e3a1" />
            <stop offset="0.5" stopColor="#d4af37" />
            <stop offset="1" stopColor="#b8932c" />
          </linearGradient>
        </defs>

        <g aria-hidden="true">
          <circle cx={C} cy={C} r="238" fill="url(#zw-halo)" />
          {/* Engraved bezel: double hairline rule and a 5/10 degree scale. Ticks stay
              at least 1px wide; the 1 degree marks would alias on 1x screens, so
              they only appear on high-density ones (globals.css). */}
          <circle cx={C} cy={C} r={R.rim} fill="rgba(13,2,33,0.35)" stroke="url(#zw-gold)" strokeWidth="1.4" />
          <circle cx={C} cy={C} r={R.rim - 3.5} fill="none" stroke="#d4af37" strokeOpacity="0.6" strokeWidth="0.6" />
          <Ticks className="zw-ticks-fine" every={1} r0={R.band1 + 6} r1={R.rim - 5} w={0.55} opacity={0.55} />
          <Ticks every={5} r0={R.band1 + 3} r1={R.rim - 5} w={1.15} opacity={0.75} />
          <Ticks every={10} r0={R.band1} r1={R.rim - 5} w={1.3} opacity={0.95} />
          {/* Sign band: a touch darker than the sky behind it */}
          <circle cx={C} cy={C} r={(R.band0 + R.band1) / 2} fill="none" stroke="rgba(9,1,26,0.42)" strokeWidth={R.band1 - R.band0} />
          <circle cx={C} cy={C} r={R.band1} fill="none" stroke="url(#zw-gold)" strokeWidth="1.2" />
          <circle cx={C} cy={C} r={R.band0} fill="none" stroke="#d4af37" strokeOpacity="0.62" strokeWidth="1" />
          <path d={BOUNDARIES} stroke="#d4af37" strokeOpacity="0.5" strokeWidth="1" />
          {/* Inner tracks for the Sun and the Moon */}
          <circle cx={C} cy={C} r={R.sun} fill="none" stroke="rgba(212,175,55,0.16)" strokeWidth="1" />
          <circle cx={C} cy={C} r={R.moon} fill="none" stroke="rgba(200,210,255,0.12)" strokeWidth="1" />
          <circle cx={C} cy={C} r={R.core + 6} fill="none" stroke="rgba(167,139,250,0.4)" strokeWidth="1" strokeDasharray="1 7" strokeLinecap="round" />
          <circle className="zw-core" cx={C} cy={C} r={R.core} fill="url(#zw-core)" stroke="#d4af37" strokeOpacity="0.45" strokeWidth="1" />
        </g>

        {/* Signs: each wedge is a link to the sign's profile */}
        {signs.map((s, i) => {
          const [gx, gy] = pt(i * 30 + 15, R.glyph)
          return (
            <Link
              key={s.slug}
              href={`/signs/${s.slug}`}
              prefetch={false}
              className="zw-sign"
              data-i={i}
              data-slug={s.slug}
              data-el={s.element.toLowerCase()}
              aria-label={`${s.name}, ${s.dates}`}
            >
              <path className="zw-seg" d={sector(i)} />
              <path className="zw-glyph" d={GLYPHS[i]} transform={`translate(${gx} ${gy}) scale(1.12)`} />
            </Link>
          )
        })}

        {/* Today's Sun and Moon (client island; never stale on a static page) */}
        <WheelMarks />
      </svg>

      <div className="zw-glint" aria-hidden="true" />

      <WheelCentre
        locale={locale}
        signs={signs.map((s) => ({ slug: s.slug, name: s.name, dates: s.dates, element: labels.elements[s.element] }))}
        sunIn={sunIn}
        moonIn={moonIn}
        labels={{ sky: labels.sky, hint: labels.hint, explore: labels.explore, sunHere: labels.sunHere, moonHere: labels.moonHere }}
      />

      {/* The Sun and Moon keys stay hidden (space kept) until their markers mount. */}
      <p className="zw-legend">
        <span className="zw-legend-key"><svg viewBox="0 0 10 10" width="9" height="9" aria-hidden="true"><circle cx="5" cy="5" r="4.5" fill="#f5d060" /></svg>{labels.sun}</span>
        <span className="zw-legend-key"><svg viewBox="0 0 10 10" width="9" height="9" aria-hidden="true"><circle cx="5" cy="5" r="4" fill="#d9def5" stroke="#8a90b8" strokeWidth="1" /></svg>{labels.moon}</span>
        <span className="zw-system">{labels.system}</span>
      </p>
    </div>
  )
}
