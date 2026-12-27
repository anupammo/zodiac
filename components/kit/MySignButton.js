'use client'
// "Remember my sign": keeps the sun sign on this device only (lib/mySign.js).
// Two clear states rather than one toggle whose label changes meaning:
//   not saved → a "Remember {sign}" button;
//   saved     → the text "★ Saved as my sign" plus a separate small "Forget" button.
// Focus moves to the control that replaces the one just pressed, and the change is announced.
// With a sign reminder on (lib/push/signRecord.js): remembering another sign moves the reminder
// to it; "Forget" first asks whether to stop the reminder too (./ForgetAsk.js, loaded on demand).
import { useEffect, useRef, useState } from 'react'
import { useTranslations } from 'next-intl'
import { useMySign, setMySign } from '@/lib/mySign'

// The sign a morning reminder follows (lib/push/signRecord.js SIGN_PUSH_KEY), read inline so this
// button, which every sign page loads, doesn't pull the record module into the shared chunk.
const reminderSlug = () => { try { return JSON.parse(localStorage.getItem('zs.push.sign') || 'null')?.slug || null } catch { return null } }
import { useAnnounce } from '@/components/LiveRegion'
import { track } from '@/lib/analytics'

export default function MySignButton({ slug, name, className = 'btn btn-outline-cosmic btn-sm' }) {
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
    setMySign(next ? slug : null)
    track('my_sign', next ? 'set' : 'clear')
    announce?.(next ? `${k('savedSign')}: ${name}. ${k('rememberHint')}` : k('forgotten'))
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
