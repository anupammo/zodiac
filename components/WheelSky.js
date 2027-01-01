'use client'

// Client islands of the hero wheel (components/ZodiacWheel.js): today's Sun and
// Moon markers, the centre read-out (which also runs the reveal spin when the
// birth-date form publishes a sign, lib/heroReveal.js) and the reveal caption. Positions are computed on the device
// from short series (Sun about 0.01 deg, Moon about 0.4 deg), so the static
// page always shows today's sky in the visitor's own time zone.
import { Fragment, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { Link, useRouter } from '@/i18n/navigation'
import { intlLocale } from '@/i18n/routing'
import { R, RAD, n360, f, pt } from '@/lib/wheelGeometry'
import { subscribeReveal, getReveal, getServerReveal, clearReveal, markLanded } from '@/lib/heroReveal'
import { track } from '@/lib/analytics'
import { useTranslations } from 'next-intl'
import MySignButton from '@/components/kit/MySignButton'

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

/** Lahiri ayanamsa (as lib/astro: 23°51′11″ at J2000, about 50.29″ a year), degrees. */
const ayanamsa = (ms) => 23.853055 + ((ms - 946728000000) / (365.25 * 864e5)) * 0.0139694
/** Today's sky in the wheel's zodiac: sidereal (the Vedic yearly hub) or tropical. */
function useWheelSky(sidereal) {
  const s = useSky()
  if (!s || !sidereal) return s
  const a = ayanamsa(s.now)
  return { ...s, sun: n360(s.sun - a), moon: n360(s.moon - a) }
}
const useReveal = () => useSyncExternalStore(subscribeReveal, getReveal, getServerReveal)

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
export function WheelMarks({ sidereal = false }) {
  const sky = useWheelSky(sidereal)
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

// Reveal spin. The ring turns clockwise until the visitor's sign sits under the
// pointer at 12 o'clock: sign i's centre (longitude 30i + 15, drawn at screen
// angle 180 - lon) reaches 270 deg after a turn of 90 + lon. A new date turns
// 1.5 to 2.5 turns in all, decelerating, overshoots by a few degrees and springs
// back, so it stops with a click under the pointer; a system switch takes the
// short way. Web Animations on the ring and each glyph (counter-rotating, same
// curve, same start), so it is all transform on the compositor.
const SPIN_MS = 2100
const PEAK = 0.88 // the overshoot peaks here, then springs back over the rest (about 250ms)
const OVER = 3 // degrees
const NUDGE_MS = 650
const UNWIND_MS = 900
const SPIN_EASE = 'cubic-bezier(0.16, 0.6, 0.2, 1)'
const reduceMotion = () => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
function spinTarget(from, i, short) {
  const delta = n360(105 + 30 * i - from)
  if (short) return from + (delta > 180 ? delta - 360 : delta)
  return from + delta + (delta < 180 ? 720 : 360)
}
/** The ring's angle on screen right now (mid-animation too), in degrees. */
function angleNow(ring) {
  const tf = getComputedStyle(ring).transform
  if (!tf || tf === 'none') return 0
  const m = new DOMMatrixReadOnly(tf)
  return Math.atan2(m.b, m.a) / RAD
}
/** Turn the ring (and counter-turn the glyphs) from one angle to another. */
function turn(root, from, to, { ms, ease, over = 0 }) {
  const ring = root.querySelector('.zw-ring')
  const glyphs = [...root.querySelectorAll('.zw-g')]
  const dir = Math.sign(to - from) || 1
  const frames = (s) => over
    ? [
        { transform: `rotate(${s * from}deg)`, easing: ease },
        { transform: `rotate(${s * (to + dir * over)}deg)`, offset: PEAK, easing: 'cubic-bezier(0.4, 0, 0.3, 1)' },
        { transform: `rotate(${s * to}deg)` },
      ]
    : [{ transform: `rotate(${s * from}deg)`, easing: ease }, { transform: `rotate(${s * to}deg)` }]
  // The resting angle is set first; the animations only run over it, so ending (or cancelling) never jumps.
  root.style.setProperty('--zw-rot', `${to}deg`)
  const anims = [ring.animate(frames(1), { duration: ms }), ...glyphs.map((g) => g.animate(frames(-1), { duration: ms }))]
  return () => anims.forEach((a) => a.cancel())
}

/**
 * Centre read-out and the Sun's halo. The read-out has four layers that are
 * always mounted and only cross-fade: today's sky (its Sun line is a link to
 * that sign, so it must never leave the DOM while it might hold focus), the
 * sign under the pointer or keyboard focus (pointer wins; focus is the
 * fallback), "reading the stars" while the ring turns, and the visitor's sign
 * once it lands. Also marks the Sun's and Moon's signs and warms the next page on intent.
 * @param {{ locale: string, signs: { slug: string, name: string, dates: string, element: string }[],
 *   sunIn: string[], moonIn: string[],
 *   labels: { sky: string, hint: string, explore: string, sunHere: string, moonHere: string,
 *     reading: string, yourSign: string, readProfile: string } }} props
 */
export function WheelCentre({ locale, signs, sunIn, moonIn, labels, hrefBase = '/signs/', openBase, openEvent = 'sign_profile', sidereal = false }) {
  const sky = useWheelSky(sidereal)
  const me = useReveal()
  const [hover, setHover] = useState(-1)
  const [focus, setFocus] = useState(-1)
  // 'sky' | 'spin' | 'me'; `shown` is the reveal on screen (it outlives `me` during the fade back).
  const [phase, setPhase] = useState('sky')
  const [shown, setShown] = useState(null)
  // The wedge lit under the pointer: set when the ring lands, not when it sets off.
  const [lit, setLit] = useState(-1)
  const ref = useRef(null)
  const rot = useRef(0)
  const stopTurn = useRef(null)
  const phaseRef = useRef('sky')
  phaseRef.current = phase
  // After the ring lands, a cursor that was left resting on the wheel is not
  // pointing at anything: the wedge that turned under it would steal the
  // read-out from the answer. Hover counts again once the pointer moves.
  const still = useRef(false)
  const router = useRouter()

  // Follow hover and focus on the server-rendered sign links by delegation.
  // The links opt out of viewport prefetch (12 pages on every desktop visit);
  // only the one the visitor is reaching for is fetched ahead.
  useEffect(() => {
    const root = ref.current?.closest('.zw')
    if (!root) return
    const at = (e) => {
      const a = e.target.closest?.('.zw-sign, .zw-sun-link, .zw-me-link')
      if (a?.dataset.slug) router.prefetch(`${a.classList.contains('zw-me-link') && a.dataset.base ? a.dataset.base : hrefBase}${a.dataset.slug}`)
      return a?.dataset.i ? Number(a.dataset.i) : -1
    }
    // Touch has no hover: a tap is a navigation, and a finger resting after a scroll is not intent.
    const over = (e) => { if (e.pointerType !== 'touch' && !still.current) setHover(at(e)) }
    const move = (e) => {
      if (!still.current || e.pointerType === 'touch') return
      still.current = false
      setHover(at(e))
    }
    const leave = () => { still.current = false; setHover(-1) }
    const fin = (e) => setFocus(at(e))
    const fout = (e) => { if (!root.contains(e.relatedTarget)) setFocus(-1) }
    root.addEventListener('pointerover', over)
    root.addEventListener('pointermove', move, { passive: true })
    root.addEventListener('pointerleave', leave)
    root.addEventListener('focusin', fin)
    root.addEventListener('focusout', fout)
    return () => {
      root.removeEventListener('pointerover', over)
      root.removeEventListener('pointermove', move)
      root.removeEventListener('pointerleave', leave)
      root.removeEventListener('focusin', fin)
      root.removeEventListener('focusout', fout)
    }
  }, [router, hrefBase])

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
      root.querySelector(`.zw-g[data-i="${i}"]`)?.classList.add(cls)
      a.setAttribute('aria-label', [signs[i].name, ...notes, signs[i].dates].join(', '))
      marked.push([a, cls, i])
    }
    if (moonSign !== sunSign) {
      mark(sunSign, 'is-sun', labels.sunHere)
      mark(moonSign, 'is-moon', labels.moonHere)
    } else mark(sunSign, 'is-sun', labels.sunHere, labels.moonHere)
    return () => marked.forEach(([a, cls, i]) => {
      a.classList.remove(cls)
      root.querySelector(`.zw-g[data-i="${i}"]`)?.classList.remove(cls)
      a.setAttribute('aria-label', `${signs[i].name}, ${signs[i].dates}`)
    })
  }, [sunSign, moonSign, signs, labels.sunHere, labels.moonHere])

  // Run the reveal: spin to the visitor's sign (or, under Reduce Motion, light
  // it where it stands), then hand over to the 'me' layer just before the ring
  // stops, so the answer arrives with the click. A new reveal during a spin
  // retargets it from where the ring is; clearing it turns the ring back home.
  useEffect(() => {
    const root = ref.current?.closest('.zw')
    const ring = root?.querySelector('.zw-ring')
    if (!ring) return
    const timers = []
    const later = (fn, ms) => timers.push(setTimeout(fn, ms))
    let off = null
    // Where the ring is now, even mid-turn; then stop any running turn there.
    const from = () => {
      if (!stopTurn.current) return rot.current
      const a = angleNow(ring)
      const k = Math.round((rot.current - a) / 360)
      stopTurn.current(); stopTurn.current = null
      return a + 360 * k
    }
    const go = (to, opts) => {
      const start = from()
      rot.current = to
      if (reduceMotion() || Math.abs(to - start) < 0.01) { root.style.setProperty('--zw-rot', `${to}deg`); return 0 }
      stopTurn.current = turn(root, start, to, opts)
      later(() => { stopTurn.current = null }, opts.ms)
      return opts.ms
    }
    const cleanup = () => { timers.forEach(clearTimeout); off?.() }

    if (!me) {
      // Back to today's sky: unwind to the nearest whole turn, so the Sun and Moon line up again.
      setPhase('sky')
      setLit(-1)
      root.classList.remove('is-revealed', 'is-spinning')
      const r = from()
      rot.current = r
      if (n360(r) !== 0) go(Math.round(r / 360) * 360, { ms: UNWIND_MS, ease: 'cubic-bezier(0.65, 0, 0.35, 1)' })
      return cleanup
    }

    root.classList.add('is-revealed')
    const land = () => {
      still.current = true
      setHover(-1)
      root.classList.remove('is-spinning')
      setShown(me)
      setPhase('me')
      setLit(me.i)
      markLanded(me.n)
    }
    if (reduceMotion()) { setLit(-1); land(); return cleanup }

    // A system switch while a sign shows: the short way round, no "reading" pause.
    const nudge = me.nudge && phaseRef.current === 'me'
    const start = nudge ? () => {
      setLit(-1)
      still.current = true
      setHover(-1)
      const ms = go(spinTarget(rot.current, me.i, true), { ms: NUDGE_MS, ease: 'cubic-bezier(0.3, 0.7, 0.25, 1)' })
      setShown(me)
      later(() => { setLit(me.i); markLanded(me.n) }, Math.max(0, ms - 120))
    } : () => {
      root.classList.add('is-spinning')
      // Start from where the ring is (mid-turn too), folded into one turn so the numbers stay small.
      rot.current = n360(from())
      const ms = go(spinTarget(rot.current, me.i), { ms: SPIN_MS, ease: SPIN_EASE, over: OVER })
      // The answer fades in about 150ms before the ring reaches its stop.
      later(land, Math.max(0, ms * PEAK - 150))
    }
    if (!nudge) {
      setShown(me)
      setLit(-1)
      setPhase('spin')
    }
    if (!me.wait) { start(); return cleanup }
    // Phones: the form just started a smooth scroll to the wheel. Spin once it has
    // settled (scrollend), with a timer for browsers without the event.
    let started = false
    const once = () => { if (!started) { started = true; off?.(); start() } }
    const hasEnd = 'onscrollend' in window
    if (hasEnd) {
      window.addEventListener('scrollend', once, { once: true })
      off = () => window.removeEventListener('scrollend', once)
    }
    later(once, hasEnd ? 1200 : 700)
    return cleanup
  }, [me])

  // Leaving the page mid-turn: stop the animations with it.
  useEffect(() => () => { stopTurn.current?.() }, [])

  // The landed sign: its wedge and glyph lit (same direct-DOM pattern as the Sun's), and one bloom.
  useEffect(() => {
    const root = ref.current?.closest('.zw')
    if (!root || lit < 0) return
    const els = [root.querySelector(`.zw-sign[data-i="${lit}"]`), root.querySelector(`.zw-g[data-i="${lit}"]`)].filter(Boolean)
    els.forEach((el) => el.classList.add('is-me'))
    root.classList.add('is-landed')
    return () => { els.forEach((el) => el.classList.remove('is-me')); root.classList.remove('is-landed') }
  }, [lit])

  // Glyphs sit outside the links (so they can counter-rotate), so they follow hover and focus here.
  const pointed = phase === 'spin' ? -1 : hover >= 0 ? hover : focus
  useEffect(() => {
    const g = pointed >= 0 && ref.current?.closest('.zw')?.querySelector(`.zw-g[data-i="${pointed}"]`)
    if (!g) return
    g.classList.add('is-hot')
    return () => g.classList.remove('is-hot')
  }, [pointed])

  const s = signs[pointed >= 0 ? pointed : 0]
  const date = sky && new Intl.DateTimeFormat(intlLocale(locale), { weekday: 'long', day: 'numeric', month: 'long' }).format(sky.now)
  const [hx, hy] = sky ? pt(sky.sun, R.sun) : [0, 0]
  const mode = pointed >= 0 ? 'is-sign' : me ? (phase === 'me' ? 'is-me' : 'is-reading') : ''
  // While a reveal is up, today's sky is not shown at all, so its Sun link
  // leaves the focus order (it stays mounted); the answer's link stays in it,
  // and focusing it brings its layer forward.
  const has = me && phase === 'me' ? ' has-me' : me ? ' has-reveal' : ''
  const meBase = (shown && openBase?.[shown.system]) || hrefBase

  return (
    <>
      {sky && (
        // An HTML layer, so its slow pulse runs on the compositor (an SVG child would repaint the wheel).
        // It sits under the SVG (z-index), as the glow did inside it, so the Sun disc stays crisp.
        <span className="zw-halo-box" aria-hidden="true">
          <span className="zw-sun-halo" style={{ left: `${f(hx / 4.8)}%`, top: `${f(hy / 4.8)}%` }} />
        </span>
      )}
      {/* A bloom under the pointer and a shimmer round the rim, once, as the sign lands. */}
      {lit >= 0 && shown && (
        <span key={shown.n} aria-hidden="true">
          <span className="zw-land" />
          <span className="zw-shimmer" />
        </span>
      )}
      <div className={`zw-center ${mode}${has}`} ref={ref}>
        <span className="zw-stack zw-layer-sky">
          <span className="zw-eyebrow">{labels.sky}</span>
          {sky ? (
            <Link href={`${hrefBase}${signs[sunSign].slug}`} prefetch={false} data-slug={signs[sunSign].slug}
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
        {/* While the ring turns: the visitor's own birth date, so the wait is theirs. */}
        <span className="zw-stack zw-layer-reading" aria-hidden="true">
          <span className="zw-eyebrow">{shown?.born || '\u00a0'}</span>
          <span className="zw-reading">{labels.reading}</span>
        </span>
        {/* The form's status region announces the result; this layer is what it looks like. */}
        <span className="zw-stack zw-layer-me">
          {shown && (
            <Fragment key={shown.n}>
              <span className="zw-eyebrow" aria-hidden="true">{labels.yourSign} · {shown.element}</span>
              <span className="zw-me-name" aria-hidden="true">{shown.name}</span>
              <span className="zw-sub" aria-hidden="true"><Range dates={shown.dates} /></span>
              <Link href={`${meBase}${shown.slug}`} prefetch={false} data-slug={shown.slug} data-base={meBase} className="zw-me-link"
                onClick={() => track(openEvent, shown.slug)}>
                {(signs[shown.i]?.read && (typeof signs[shown.i].read === 'string' ? signs[shown.i].read : signs[shown.i].read[shown.system])) || <>{labels.readProfile}<span className="visually-hidden">, {shown.name}</span></>}<span aria-hidden="true">→</span>
              </Link>
            </Fragment>
          )}
        </span>
      </div>
    </>
  )
}

/** "22 November – 21 December", allowed to break only after the dash. */
function Range({ dates }) {
  const [a, b] = dates.split(' – ')
  if (!b) return dates
  return <><span className="zw-nw">{a}{'\u00a0'}–</span> <span className="zw-nw">{b}</span></>
}

/**
 * Under the wheel, after a reveal: three of the sign's strengths, the next
 * steps (today's horoscope for the sign, another date) and, for a Sidereal
 * answer, a note that the wheel's own dates are Tropical. Shown by the wheel's
 * state classes (globals.css).
 * @param {{ tryAnother: string, horoscope: string, system: string }} props
 */
export function WheelCaption({ tryAnother, horoscope, system }) {
  const me = useReveal()
  const k = useTranslations('kit')
  // Daily horoscopes are Western: a Sidereal answer with another Western sign links that sign's,
  // by name, so it matches the sign saved next to it (me.keep).
  const daily = me ? (me.keep?.slug || me.slug) : null
  return (
    <div className="zw-caption">
      <p className="zw-traits">{me ? me.traits.join(' · ') : '\u00a0'}</p>
      <div className="zw-next">
        <button type="button" className="zw-again" onClick={clearReveal}>
          <i className="fas fa-rotate-left me-2" aria-hidden="true" />{tryAnother}
        </button>
        <Link href={daily ? `/horoscope?sign=${daily}` : '/horoscope'} prefetch={false} className="zw-today"
          onClick={() => daily && track('sign_horoscope', daily)}>
          {me?.keep ? k('horoscopeWestern', { sign: me.keep.name }) : horoscope}<span aria-hidden="true">→</span>
        </Link>
        {/* The moment of discovery offers "Remember {sign}" (kept on this device only). The saved
            sign is Western (lib/mySign.js): a Sidereal answer whose date has another Western sign
            offers that one, by name ("Save Western sign: Aries"), never the rashi (me.keep). */}
        {me && (me.keep
          ? <MySignButton slug={me.keep.slug} name={me.keep.name} western={me.name} className="zw-again" />
          : <MySignButton slug={me.slug} name={me.name} className="zw-again" />)}
      </div>
      {/* Always in the layout (so the slot never changes height); shown for a Sidereal answer. */}
      <p className={`zw-wheel-note${me?.system === 'sidereal' ? ' is-on' : ''}`}>{system}</p>
    </div>
  )
}
