'use client'
// "{sign} is also used for your morning reminder." [Forget and stop reminder] [Keep my sign]
// Shown by MySignButton ("Forget") and the home card ("Not my sign") when a sign reminder is on.
// Loaded on demand. Focus starts on the first button; the caller restores focus on "Keep".
import { useEffect, useRef, useState } from 'react'
import { useTranslations } from 'next-intl'
import { stopSignPush } from '@/lib/push/signActions'
import { track } from '@/lib/analytics'

export default function ForgetAsk({ id, name, onStop, onKeep }) {
  const k = useTranslations('kit.signPush')
  const app = useTranslations('app')
  const first = useRef(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(false)
  useEffect(() => { first.current?.focus() }, [])
  const stop = async () => {
    setBusy(true); setError(false)
    try {
      const result = await stopSignPush()
      if (result === 'deleted') track('push_off')
      track('sign_push', 'stop')
      onStop()
    } catch { setError(true); setBusy(false) }
  }
  const keep = () => { track('sign_push', 'keep'); onKeep() }
  const onKeyDown = (e) => { if (e.key === 'Escape') { e.stopPropagation(); keep() } }
  return (
    <div className="kit-forget-ask" role="group" aria-labelledby={id} onKeyDown={onKeyDown}>
      <p id={id} className="small mb-2">{k('forgetAsk', { sign: name })}</p>
      <div className="push-ask-actions">
        <button ref={first} type="button" className="btn btn-sm btn-outline-cosmic" onClick={stop} disabled={busy}>{k('forgetStop')}</button>
        <button type="button" className="btn btn-sm btn-cosmic" onClick={keep} disabled={busy}>{k('forgetKeep')}</button>
      </div>
      {error && <p className="small mt-2 mb-0 kit-signpush-error" role="alert">{app('pushError')}</p>}
    </div>
  )
}
