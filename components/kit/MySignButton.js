'use client'
// "Remember my sign": keeps the sun sign on this device only (lib/mySign.js).
// Two clear states rather than one toggle whose label changes meaning:
//   not saved → a "Remember {sign}" button;
//   saved     → the text "★ Saved as my sign" plus a separate small "Forget" button.
// Focus moves to the control that replaces the one just pressed, and the change is announced.
// With a sign reminder on (lib/push/signRecord.js): remembering another sign moves the reminder
// to it; "Forget" first asks whether to stop the reminder too (./ForgetAsk.js, loaded on demand).
// `slug` is always a tropical (Western) sign. western: the rashi's name when the button sits
// under a Sidereal answer and saves the Western sign of that date instead (home hero,
// components/WheelSky.js): the button, its hint, the saved label and the announcement then say
// "Western sign" by name, so the rashi is never taken for the saved sign.
// RevealSignButton: the same choice for a birth-date answer (lib/heroReveal.js), shared by the
// home hero's caption and the Vedic yearly hub's result card.
import { useEffect, useRef, useState } from 'react'
import { useTranslations } from 'next-intl'
import { useMySign, setMySign } from '@/lib/mySign'

// The sign a morning reminder follows (lib/push/signRecord.js SIGN_PUSH_KEY), read inline so this
// button, which every sign page loads, doesn't pull the record module into the shared chunk.
const reminderSlug = () => { try { return JSON.parse(localStorage.getItem('zs.push.sign') || 'null')?.slug || null } catch { return null } }
import { useAnnounce } from '@/components/LiveRegion'
import { track } from '@/lib/analytics'

export default function MySignButton({ slug, name, western, className = 'btn btn-outline-cosmic btn-sm' }) {
  const k = useTranslations('kit')
  const sp = useTranslations('kit.signPush')
  const announce = useAnnounce()
  const mine = useMySign()
  const on = mine === slug
  const remember = useRef(null)
  const forget = useRef(null)
  const moved = useRef(false)
  const [Ask, setAsk] = useState(null) // the ForgetAsk component while the question is open
  useEffect(() => {
    if (!moved.current) return
    moved.current = false
    ;(on ? forget : remember).current?.focus()
  }, [on])
  const change = (next) => {
    moved.current = true
    setMySign(next ? slug : null, western ? { from: 'sidereal' } : undefined)
    track('my_sign', next ? (western ? 'set-western' : 'set') : 'clear')
    announce?.(!next ? k('forgotten') : western ? k('westernSaved', { sign: name }) : `${k('savedSign')}: ${name}. ${k('rememberHint')}`)
    // The morning reminder follows the remembered sign.
    const followed = next && reminderSlug()
    if (followed && followed !== slug) {
      import('@/lib/push/signActions').then((m) => m.syncSignPush(slug)).then((r) => {
        if (r !== 'ok') return
        announce?.(sp('moved', { sign: name }))
        track('sign_push', 'change')
      }).catch(() => {})
    }
  }
  const askOrForget = () => {
    if (reminderSlug() !== slug) { change(false); return }
    import('./ForgetAsk').then((m) => setAsk(() => m.default)).catch(() => change(false))
  }
  const hint = western ? k('westernHint', { sign: name, vedic: western }) : k('rememberHint')
  const hintId = western ? `mysign-west-${slug}` : undefined
  if (!on) {
    return (
      <>
        <button ref={remember} type="button" className={`${className} kit-mysign`} onClick={() => change(true)} title={hint} aria-describedby={hintId}>
          <i className="far fa-star me-2" aria-hidden="true" />
          {western ? k('rememberWestern', { sign: name }) : k('rememberSign', { sign: name })}
        </button>
        {/* The button's description only (aria-describedby reads hidden nodes); aria-hidden so
            line-by-line reading does not hear it a second time. */}
        {western && <span id={hintId} className="visually-hidden" aria-hidden="true">{hint}</span>}
      </>
    )
  }
  return (
    <span className="kit-saved">
      <span className="kit-saved-label" title={western ? k('westernSaved', { sign: name }) : hint}>
        <i className="fas fa-star me-2" aria-hidden="true" />{western ? k('savedWestern', { sign: name }) : k('savedSign')}
      </span>
      <button ref={forget} type="button" className="kit-forget" onClick={askOrForget} aria-label={k('forgetLabel', { sign: name })} aria-expanded={Ask ? true : undefined} disabled={Boolean(Ask)}>
        {k('forget')}
      </button>
      {Ask && (
        <Ask id={`forget-ask-${slug}`} name={name}
          onStop={() => { setAsk(null); change(false) }}
          onKeep={() => { setAsk(null); setTimeout(() => forget.current?.focus(), 0) }} />
      )}
    </span>
  )
}

/**
 * "Remember" for a birth-date answer (lib/heroReveal.js state, set by components/ZodiacFinder.js):
 * a Sidereal answer whose date has another Western sign saves that one, by name (me.keep:
 * "Save Western sign: Aries" under Meena), else the answer's own sign.
 */
export function RevealSignButton({ me, className }) {
  return me.keep
    ? <MySignButton slug={me.keep.slug} name={me.keep.name} western={me.name} className={className} />
    : <MySignButton slug={me.slug} name={me.name} className={className} />
}
