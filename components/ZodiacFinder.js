'use client'
// The home hero's birth-date form: one slim row (date + gold call to action)
// and the zodiac system under it. The answer is shown by the wheel beside it
// (components/WheelSky.js spins to the sign, via lib/heroReveal.js); this
// component only computes the sign, announces it and, on phones, brings the
// wheel into view.
import { useState, useEffect, useRef, useSyncExternalStore } from 'react'
import { useTranslations, useLocale } from 'next-intl'
import { getZodiacSign, signToRemember } from '@/lib/zodiacLogic'
import { getSignBySlug, getAllSlugs } from '@/lib/signs'
import { scrollBehavior } from '@/lib/motion'
import { intlLocale } from '@/i18n/routing'
import { track } from '@/lib/analytics'
import { revealSign, clearReveal, subscribeReveal, getReveal, getServerReveal } from '@/lib/heroReveal'

const SLUGS = getAllSlugs()
const GAP = 12 // px between the navbar and the wheel after the scroll

/**
 * Phones and tablets: the wheel is below the form. Bring it into the space
 * between the fixed navbar and the bottom tab bar: with its caption when both
 * fit, else the disc itself (its gold pointer at the top, where the sign
 * lands), else the disc centred. Returns true when a smooth scroll was started.
 */
function bringWheelIntoView(form) {
  // The wheel of this form's own section (the home hero, or a yearly hub's).
  const wheel = form?.closest('section')?.querySelector('.zw') || document.querySelector('.hero-home .zw')
  const disc = wheel?.querySelector('.zw-svg')
  if (!wheel || !disc) return false
  const navBottom = Math.max(0, document.querySelector('.navbar-cosmic')?.getBoundingClientRect().bottom || 0)
  const bar = document.querySelector('.tabbar')
  const barTop = bar && getComputedStyle(bar).display !== 'none' ? Math.min(window.innerHeight, bar.getBoundingClientRect().top) : window.innerHeight
  const lo = navBottom + GAP
  const hi = barTop - GAP
  const all = wheel.getBoundingClientRect()
  const d = disc.getBoundingClientRect()
  // The pointer sits a little above the disc's box.
  const dTop = d.top - d.height * 0.02
  if (all.top >= lo && all.bottom <= hi) return false
  const offset = all.bottom - all.top <= hi - lo ? all.top - lo
    : d.bottom - dTop <= hi - lo ? dTop - lo
    : (dTop + d.bottom) / 2 - (lo + hi) / 2
  const y = Math.max(0, Math.round(window.scrollY + offset))
  if (Math.abs(y - window.scrollY) < 2) return false
  const behavior = scrollBehavior()
  window.scrollTo({ top: y, behavior })
  return behavior === 'smooth'
}

// traits: { [slug]: the sign's first three strengths in this language }, from the page
// (the full sign texts stay on the server). defaultSystem: the toggle's first position
// ('sidereal' on the Vedic yearly hub). event: the analytics name of a reveal.
export default function ZodiacFinder({ traits = {}, defaultSystem = 'tropical', event = 'sign_reveal' }) {
  const t = useTranslations('finder')
  const terms = useTranslations('terms')
  const locale = useLocale()
  const [birthDate, setBirthDate] = useState('')
  const [system, setSystem] = useState(defaultSystem)
  const [error, setError] = useState('')
  const [said, setSaid] = useState('')
  const [maxDate, setMaxDate] = useState('')
  const inputRef = useRef(null)
  const revealed = useSyncExternalStore(subscribeReveal, getReveal, getServerReveal)
  const wasRevealed = useRef(false)

  useEffect(() => {
    // Calculate max date once on client to ensure consistency
    const today = new Date()
    const pad = (n) => String(n).padStart(2, '0')
    setMaxDate(`${today.getFullYear()}-${pad(today.getMonth() + 1)}-${pad(today.getDate())}`)
  }, [])

  // The reveal lives in a module store, which outlives a client-side navigation:
  // clear it with the form, so Back to the home page shows today's sky, not a
  // replayed spin beside an empty field.
  useEffect(() => clearReveal, [])

  // "Try another date" under the wheel clears the reveal: put the visitor back in the field.
  useEffect(() => {
    if (wasRevealed.current && !revealed) {
      setSaid('')
      inputRef.current?.focus({ preventScroll: true })
    }
    wasRevealed.current = !!revealed
  }, [revealed])

  // On a yearly hub an invalid date also takes the previous answer (and its 2027 card) away,
  // so an error never sits next to another date's result. The home page keeps its answer.
  const fail = (msg) => {
    setError(msg)
    if (event === 'yearly_reveal' && revealed) { clearReveal(); setSaid('') }
    inputRef.current?.focus()
  }
  const find = (sys, { scroll, nudge }) => {
    if (!birthDate) return fail(t('error'))
    // The field's max is advisory only (the form is noValidate, for its own messages).
    if (maxDate && birthDate > maxDate) return fail(t('errorFuture'))
    setError('')
    // A local, synchronous calculation: the wheel starts turning at once.
    const slug = getZodiacSign(birthDate, sys)
    const sign = slug && getSignBySlug(slug, locale)
    if (!sign) return
    const dates = sign.dates[sys]
    const [y, m, d] = birthDate.split('-').map(Number)
    // setUTCFullYear, not Date.UTC: that maps years 0-99 to 1900-1999.
    const at = new Date(0)
    at.setUTCFullYear(y, m - 1, d)
    // What "Remember" saves: the saved sign is Western everywhere (lib/mySign.js), so a
    // Sidereal answer offers the Western sign of the same date when that is another sign.
    const west = sys === 'sidereal' ? signToRemember(birthDate) : slug
    const keep = west && west !== slug ? { slug: west, name: getSignBySlug(west, locale).name } : null
    const born = new Intl.DateTimeFormat(intlLocale(locale), { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(at)
    revealSign({
      i: SLUGS.indexOf(slug), slug, name: sign.name, element: terms(`elements.${sign.element}`), dates,
      traits: traits[slug] || [], system: sys, birthDate, born, keep,
      wait: scroll ? bringWheelIntoView(inputRef.current) : false, nudge,
    })
    setSaid(t('announce', { sign: sign.name, dates }))
    track(event, event === 'sign_reveal' ? `${slug}-${sys}` : `${slug}-${sys === 'sidereal' ? 'vedic' : 'western'}`)
  }

  const pick = (sys) => {
    setSystem(sys)
    // Already showing the sign for the date in the field: turn the short way to
    // the other system's sign (bringing the wheel into view first on phones).
    // A date typed but not yet submitted waits for the button.
    if (revealed && birthDate && birthDate === revealed.birthDate && sys !== revealed.system) find(sys, { scroll: true, nudge: true })
  }

  // Once the wheel shows this date's sign, its "Read your profile" link is the
  // one primary action: the form's button steps back to an outline.
  const quiet = !!revealed && revealed.birthDate === birthDate

  return (
    <form className="hf" noValidate onSubmit={(e) => { e.preventDefault(); find(system, { scroll: true, nudge: false }) }}>
      <label className="hf-label" htmlFor="birth-date">{t('dob')}</label>
      <div className={`hf-bar${error ? ' is-invalid' : ''}`}>
        <input
          ref={inputRef}
          type="date"
          id="birth-date"
          className={`hf-input${birthDate ? '' : ' is-empty'}`}
          value={birthDate}
          onChange={(e) => { setBirthDate(e.target.value); if (error) setError('') }}
          max={maxDate}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? 'birth-date-error' : undefined}
        />
        <button type="submit" className={`btn hf-cta ${quiet ? 'is-quiet' : 'btn-gold'}`}>
          <i className="fas fa-wand-magic-sparkles me-2" aria-hidden="true" />
          {t('reveal')}
        </button>
      </div>
      {error && (
        <p className="hf-error" id="birth-date-error" role="alert">
          <i className="fas fa-exclamation-circle me-1" aria-hidden="true" />
          {error}
        </p>
      )}

      <div className="hf-system">
        <div className="zodiac-toggle hf-toggle" role="group" aria-label={t('system')}>
          {['tropical', 'sidereal'].map((sys) => (
            <button key={sys} type="button" aria-pressed={system === sys} onClick={() => pick(sys)}
              className={system === sys ? 'active' : ''}>
              <i className={`fas ${sys === 'tropical' ? 'fa-sun' : 'fa-moon'} me-2`} aria-hidden="true" />
              {t(sys)}
            </button>
          ))}
        </div>
        <p className="hf-hint">{system === 'tropical' ? t('tropicalHint') : t('siderealHint')}</p>
      </div>

      {/* Stays mounted so each new answer is announced. */}
      <p className="visually-hidden" role="status" aria-live="polite">{said}</p>
    </form>
  )
}
