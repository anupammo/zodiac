'use client'

// Client islands of the hero wheel (components/ZodiacWheel.js): today's Sun and
// Moon markers, and the centre read-out. Positions are computed on the device
// from short series (Sun about 0.01 deg, Moon about 0.4 deg), so the static
// page always shows today's sky in the visitor's own time zone.
import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { Link, useRouter } from '@/i18n/navigation'
import { intlLocale } from '@/i18n/routing'
import { R, RAD, n360, f, pt } from '@/lib/wheelGeometry'

/** Tropical longitudes of the Sun and Moon (low-precision series, J2000 epoch). */
function skyAt(ms) {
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

// One shared store for every island on the page, so they can never disagree:
// recomputed every 10 minutes and whenever the tab comes back into view (a tab
// left open overnight shows the right day). Null on the server and until mounted.
let sky = null
const subs = new Set()
let stop = null
function refresh() { sky = skyAt(Date.now()); subs.forEach((fn) => fn()) }
function subscribe(fn) {
  subs.add(fn)
  if (!stop) {
    const onVisible = () => { if (document.visibilityState === 'visible') refresh() }
    const id = setInterval(refresh, 10 * 60 * 1000)
    document.addEventListener('visibilitychange', onVisible)
    stop = () => { clearInterval(id); document.removeEventListener('visibilitychange', onVisible) }
    queueMicrotask(refresh)
  }
  return () => {
    subs.delete(fn)
    if (!subs.size && stop) { stop(); stop = null; sky = null }
  }
}
const useSky = () => useSyncExternalStore(subscribe, () => sky, () => null)

// Lit part of a Moon disc of radius r for an elongation e (Moon - Sun), as seen from the north.
function moonLit(e, r) {
  const k = Math.cos(e * RAD)
  const rx = f(Math.abs(k) * r)
  const gibbous = k < 0
  return e < 180
    ? `M0 ${-r}A${r} ${r} 0 0 1 0 ${r}A${rx} ${r} 0 0 ${gibbous ? 1 : 0} 0 ${-r}Z`
    : `M0 ${-r}A${r} ${r} 0 0 0 0 ${r}A${rx} ${r} 0 0 ${gibbous ? 0 : 1} 0 ${-r}Z`
}

const RAYS = Array.from({ length: 8 }, (_, i) => {
  const a = i * 45 * RAD
  return `M${f(10.5 * Math.cos(a))} ${f(10.5 * Math.sin(a))}L${f(13.5 * Math.cos(a))} ${f(13.5 * Math.sin(a))}`
}).join('')

/** Sun and Moon markers, inside the wheel's SVG. Nothing until mounted. */
export function WheelMarks() {
  const sky = useSky()
  if (!sky) return null
  const [sx, sy] = pt(sky.sun, R.sun)
  const [mx, my] = pt(sky.moon, R.moon)
  return (
    <g className="zw-bodies" aria-hidden="true">
      <defs>
        <radialGradient id="zw-moonglow">
          <stop offset="0" stopColor="#dfe4ff" stopOpacity="0.22" />
          <stop offset="1" stopColor="#dfe4ff" stopOpacity="0" />
        </radialGradient>
      </defs>
      <path d={`M${pt(sky.sun, R.core + 2).join(' ')}L${pt(sky.sun, R.band0 - 2).join(' ')}`} stroke="rgba(245,208,96,0.5)" strokeWidth="1" strokeDasharray="2 3" />
      <path d={`M${pt(sky.moon, R.core + 2).join(' ')}L${pt(sky.moon, R.band0 - 2).join(' ')}`} stroke="rgba(220,226,255,0.28)" strokeWidth="1" strokeDasharray="2 3" />
      <g transform={`translate(${mx} ${my})`} opacity="0.85">
        <circle r="14" fill="url(#zw-moonglow)" />
        <circle r="6.5" fill="#1b1240" stroke="rgba(220,226,255,0.5)" strokeWidth="0.75" />
        <path d={moonLit(n360(sky.moon - sky.sun), 6.5)} fill="#d9def5" />
      </g>
      <g transform={`translate(${sx} ${sy})`}>
        <path d={RAYS} stroke="#f5d060" strokeWidth="1.3" strokeLinecap="round" />
        <circle r="7.5" fill="#f5d060" />
        <circle r="7.5" fill="none" stroke="#fff3c4" strokeWidth="0.8" strokeOpacity="0.8" />
        <circle r="2" fill="#b8901f" />
      </g>
    </g>
  )
}

/**
 * Centre read-out and the Sun's halo. The read-out has two layers that are
 * always mounted and only cross-fade: today's sky (its Sun line is a link to
 * that sign, so it must never leave the DOM while it might hold focus) and the
 * sign under the pointer or keyboard focus (pointer wins; focus is the fallback).
 * Also marks the Sun's and Moon's signs and warms the next page on intent.
 * @param {{ locale: string, signs: { slug: string, name: string, dates: string, element: string }[],
 *   sunIn: string[], moonIn: string[],
 *   labels: { sky: string, hint: string, explore: string, sunHere: string, moonHere: string } }} props
 */
export function WheelCentre({ locale, signs, sunIn, moonIn, labels }) {
  const sky = useSky()
  const [hover, setHover] = useState(-1)
  const [focus, setFocus] = useState(-1)
  const ref = useRef(null)
  const router = useRouter()

  // Follow hover and focus on the server-rendered sign links by delegation.
  // The links opt out of viewport prefetch (12 pages on every desktop visit);
  // only the one the visitor is reaching for is fetched ahead.
  useEffect(() => {
    const root = ref.current?.closest('.zw')
    if (!root) return
    const at = (e) => {
      const a = e.target.closest?.('.zw-sign, .zw-sun-link')
      if (a?.dataset.slug) router.prefetch(`/signs/${a.dataset.slug}`)
      return a?.dataset.i ? Number(a.dataset.i) : -1
    }
    const over = (e) => setHover(at(e))
    const leave = () => setHover(-1)
    const fin = (e) => setFocus(at(e))
    const fout = (e) => { if (!root.contains(e.relatedTarget)) setFocus(-1) }
    root.addEventListener('pointerover', over)
    root.addEventListener('pointerleave', leave)
    root.addEventListener('focusin', fin)
    root.addEventListener('focusout', fout)
    return () => {
      root.removeEventListener('pointerover', over)
      root.removeEventListener('pointerleave', leave)
      root.removeEventListener('focusin', fin)
      root.removeEventListener('focusout', fout)
    }
  }, [router])

  const sunSign = sky ? Math.floor(sky.sun / 30) : -1
  const moonSign = sky ? Math.floor(sky.moon / 30) : -1

  // Highlight today's signs and say so in their accessible names. This touches
  // server-rendered links directly, on purpose: the wedges stay zero-JS, and
  // React never re-renders them (their props are static for the page's life),
  // so it cannot undo the marks. The cleanup restores the server markup.
  useEffect(() => {
    const root = ref.current?.closest('.zw')
    if (!root || sunSign < 0) return
    const marked = []
    const mark = (i, cls, ...notes) => {
      const a = root.querySelector(`.zw-sign[data-i="${i}"]`)
      if (!a) return
      a.classList.add(cls)
      a.setAttribute('aria-label', [signs[i].name, ...notes, signs[i].dates].join(', '))
      marked.push([a, cls, i])
    }
    if (moonSign !== sunSign) {
      mark(sunSign, 'is-sun', labels.sunHere)
      mark(moonSign, 'is-moon', labels.moonHere)
    } else mark(sunSign, 'is-sun', labels.sunHere, labels.moonHere)
    return () => marked.forEach(([a, cls, i]) => {
      a.classList.remove(cls)
      a.setAttribute('aria-label', `${signs[i].name}, ${signs[i].dates}`)
    })
  }, [sunSign, moonSign, signs, labels.sunHere, labels.moonHere])

  const shown = hover >= 0 ? hover : focus
  const s = signs[shown >= 0 ? shown : 0]
  const date = sky && new Intl.DateTimeFormat(intlLocale(locale), { weekday: 'long', day: 'numeric', month: 'long' }).format(sky.now)
  const [hx, hy] = sky ? pt(sky.sun, R.sun) : [0, 0]

  return (
    <>
      {sky && (
        // An HTML layer, so its slow pulse runs on the compositor (an SVG child would repaint the wheel).
        // It sits under the SVG (z-index), as the glow did inside it, so the Sun disc stays crisp.
        <span className="zw-halo-box" aria-hidden="true">
          <span className="zw-sun-halo" style={{ left: `${f(hx / 4.8)}%`, top: `${f(hy / 4.8)}%` }} />
        </span>
      )}
      <div className={`zw-center${shown >= 0 ? ' is-sign' : ''}`} ref={ref}>
        <span className="zw-stack zw-layer-sky">
          <span className="zw-eyebrow">{labels.sky}</span>
          {sky ? (
            <Link href={`/signs/${signs[sunSign].slug}`} prefetch={false} data-slug={signs[sunSign].slug}
              className="zw-title zw-sun-link">{sunIn[sunSign]}</Link>
          ) : (
            // Server and pre-hydration fallback: same four rows, so nothing jumps.
            <span className="zw-title zw-title-hint">{labels.hint}</span>
          )}
          <span className="zw-sub">{sky ? moonIn[moonSign] : '\u00a0'}</span>
          <span className="zw-date">{date || '\u00a0'}</span>
        </span>
        {/* Visual only: the focused link's own name already says all of this. */}
        <span className="zw-stack zw-layer-sign" aria-hidden="true">
          <span className="zw-eyebrow">{s.element}</span>
          <span className="zw-title">{s.name}</span>
          <span className="zw-sub">{s.dates}</span>
          <span className="zw-date zw-explore">{labels.explore} →</span>
        </span>
      </div>
    </>
  )
}
