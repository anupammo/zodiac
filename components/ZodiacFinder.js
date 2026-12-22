'use client'
// The home hero's birth-date form: one slim row (date + gold call to action)
// and the zodiac system under it. The answer is shown by the wheel beside it
// (components/WheelSky.js spins to the sign, via lib/heroReveal.js); this
// component only computes the sign, announces it and, on phones, brings the
// wheel into view.
import { useState, useEffect, useRef, useSyncExternalStore } from 'react'
import { useTranslations, useLocale } from 'next-intl'
import { getZodiacSign } from '@/lib/zodiacLogic'
import { getSignBySlug, getAllSlugs } from '@/lib/zodiacData'
import { scrollBehavior } from '@/lib/motion'
import { intlLocale } from '@/i18n/routing'
import { track } from '@/lib/analytics'
import { revealSign, clearReveal, subscribeReveal, getReveal, getServerReveal } from '@/lib/heroReveal'

const SLUGS = getAllSlugs()
const GAP = 12 // px between the navbar and the wheel after the scroll

/**
 * Phones and tablets: the wheel is below the form. Scroll it to just under the
 * fixed navbar (or, when the wheel and its caption are taller than the space
 * left, centre them in it). Returns true when a smooth scroll was started.
 */
function bringWheelIntoView() {
  const wheel = document.querySelector('.hero-home .zw')
  if (!wheel) return false
  const navBottom = Math.max(0, document.querySelector('.navbar-cosmic')?.getBoundingClientRect().bottom || 0)
  const { top, bottom } = wheel.getBoundingClientRect()
  const room = window.innerHeight - navBottom - GAP
  if (top >= navBottom && bottom <= window.innerHeight) return false
  const offset = bottom - top <= room ? top - navBottom - GAP : (top + bottom) / 2 - (navBottom + window.innerHeight) / 2
  const y = Math.max(0, Math.round(window.scrollY + offset))
  if (Math.abs(y - window.scrollY) < 2) return false
  const behavior = scrollBehavior()
  window.scrollTo({ top: y, behavior })
  return behavior === 'smooth'
}

export default function ZodiacFinder() {
  const t = useTranslations('finder')
  const terms = useTranslations('terms')
  const locale = useLocale()
  const [birthDate, setBirthDate] = useState('')
  const [system, setSystem] = useState('tropical')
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

  const find = (sys, { scroll, nudge }) => {
    if (!birthDate) {
      setError(t('error'))
      inputRef.current?.focus()
      return
    }
    setError('')
    // A local, synchronous calculation: the wheel starts turning at once.
    const slug = getZodiacSign(birthDate, sys)
    const sign = slug && getSignBySlug(slug, locale)
    if (!sign) return
    const dates = sign.dates[sys]
    const [y, m, d] = birthDate.split('-').map(Number)
    const born = new Intl.DateTimeFormat(intlLocale(locale), { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })
      .format(new Date(Date.UTC(y, m - 1, d)))
    revealSign({
      i: SLUGS.indexOf(slug), slug, name: sign.name, element: terms(`elements.${sign.element}`), dates,
      traits: sign.traits.positive.slice(0, 3), system: sys, birthDate, born,
      wait: scroll ? bringWheelIntoView() : false, nudge,
    })
    setSaid(t('announce', { sign: sign.name, dates }))
    track('sign_reveal', `${slug}-${sys}`)
  }

  const pick = (sys) => {
    setSystem(sys)
    // Already showing a sign for this date: turn the short way to the other system's sign.
    if (revealed && birthDate && sys !== revealed.system) find(sys, { scroll: false, nudge: revealed.birthDate === birthDate })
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
