'use client'
// "Remember my sign": keeps the sun sign on this device only (lib/mySign.js).
// Two clear states rather than one toggle whose label changes meaning:
//   not saved → a "Remember {sign}" button;
//   saved     → the text "★ Saved as my sign" plus a separate small "Forget" button.
// Focus moves to the control that replaces the one just pressed, and the change is announced.
import { useEffect, useRef } from 'react'
import { useTranslations } from 'next-intl'
import { useMySign, setMySign } from '@/lib/mySign'
import { useAnnounce } from '@/components/LiveRegion'
import { track } from '@/lib/analytics'

export default function MySignButton({ slug, name, className = 'btn btn-outline-cosmic btn-sm' }) {
  const k = useTranslations('kit')
  const announce = useAnnounce()
  const mine = useMySign()
  const on = mine === slug
  const remember = useRef(null)
  const forget = useRef(null)
  const moved = useRef(false)
  useEffect(() => {
    if (!moved.current) return
    moved.current = false
    ;(on ? forget : remember).current?.focus()
  }, [on])
  const change = (next) => {
    moved.current = true
    setMySign(next ? slug : null)
    track('my_sign', next ? 'set' : 'clear')
    announce?.(next ? `${k('savedSign')}: ${name}. ${k('rememberHint')}` : k('forgotten'))
  }
  if (!on) {
    return (
      <button ref={remember} type="button" className={`${className} kit-mysign`} onClick={() => change(true)} title={k('rememberHint')}>
        <i className="far fa-star me-2" aria-hidden="true" />
        {k('rememberSign', { sign: name })}
      </button>
    )
  }
  return (
    <span className="kit-saved">
      <span className="kit-saved-label" title={k('rememberHint')}>
        <i className="fas fa-star me-2" aria-hidden="true" />{k('savedSign')}
      </span>
      <button ref={forget} type="button" className="kit-forget" onClick={() => change(false)} aria-label={k('forgetLabel', { sign: name })}>
        {k('forget')}
      </button>
    </span>
  )
}
