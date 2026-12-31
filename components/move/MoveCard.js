'use client'
// "We've moved to <canonical host>", shown on an old address (docs/MOVE.md). Loaded only there,
// by MoveGate. With nothing on this phone to move it shows nothing and goes straight to the
// same page on the new address; otherwise one button packs the data into the new address's
// #fragment (never sent to a server) and goes to its move page.
import { useEffect, useMemo, useRef, useState } from 'react'
import { createTranslator, useLocale } from 'next-intl'
import { inspect, startMove } from '@/lib/move/client'
import { summarize } from '@/lib/move/data'
import { CANONICAL_HOST } from '@/lib/move/host'
import { itemLines, ItemList } from './items'

const LATER = 'zs-move-later' // sessionStorage: "Not now" lasts until the browser is closed

export default function MoveCard() {
  const locale = useLocale()
  const [messages, setMessages] = useState(null)
  const [device, setDevice] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(false)
  const [offline, setOffline] = useState(false)
  const ref = useRef(null)

  useEffect(() => {
    const found = inspect()
    if (!found.any) { startMove().catch(() => {}); return }
    // ?move=1 (the canonical address's "Bring them from the old address" link) always shows the card.
    const asked = new URLSearchParams(window.location.search).has('move')
    try { if (!asked && sessionStorage.getItem(LATER)) return } catch { /* storage blocked */ }
    setDevice(found.device)
    import(`@/messages/move/${locale}.json`).then((m) => setMessages(m.default)).catch(() => {})
    const net = () => setOffline(!navigator.onLine)
    net()
    window.addEventListener('online', net)
    window.addEventListener('offline', net)
    return () => { window.removeEventListener('online', net); window.removeEventListener('offline', net) }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const t = useMemo(() => (messages ? createTranslator({ locale, messages: { move: messages }, namespace: 'move' }) : null), [messages, locale])
  useEffect(() => { if (t && device && ref.current && !ref.current.open) ref.current.showModal() }, [t, device])

  if (!t || !device) return null
  const lines = itemLines(summarize({}, device, { w: device.w }), t)
  const go = async () => {
    setBusy(true); setError(false)
    try { await startMove() } catch { setError(true); setBusy(false) }
  }
  const later = () => {
    try { sessionStorage.setItem(LATER, '1') } catch { /* storage blocked */ }
    ref.current?.close()
    setDevice(null)
  }

  return (
    <dialog ref={ref} className="sheet" aria-labelledby="move-title" aria-describedby="move-body" style={{ maxWidth: 480 }}
      onCancel={(e) => { e.preventDefault(); later() }}>
      <div className="d-flex align-items-center gap-3 mb-3">
        <img src="/favicon-96x96.png" alt="" width="48" height="48" style={{ borderRadius: 12, flex: 'none' }} />
        <div className="min-w-0">
          <p className="eyebrow m-0">{t('card.eyebrow')}</p>
          <h2 id="move-title" className="confirm-title m-0" style={{ overflowWrap: 'anywhere' }}>{t('card.title', { host: CANONICAL_HOST })}</h2>
        </div>
      </div>
      <p id="move-body" className="confirm-text mb-3">{t('card.body')}</p>
      {lines.length > 0 && (
        <div className="glass p-3 mb-3 small">
          <p className="muted mb-2">{t('card.onPhone')}</p>
          <ItemList lines={lines} />
        </div>
      )}
      {error && <div className="alert alert-cosmic small py-2 mb-3" role="alert">{t('card.error')}</div>}
      {offline && <p className="small muted mb-2" role="status">{t('card.offline')}</p>}
      <button type="button" className="btn btn-gold btn-lg w-100" style={{ color: '#1a0533' }} onClick={go} disabled={busy || offline} aria-busy={busy}>
        {busy ? t('card.moving') : t('card.button')}
        {!busy && <i className="fas fa-arrow-right ms-2" aria-hidden="true" />}
      </button>
      <p className="small muted mt-3 mb-1 d-flex gap-2">
        <i className="fas fa-mobile-screen mt-1" aria-hidden="true" />
        <span>{t('card.appNote', { host: CANONICAL_HOST })}</span>
      </p>
      <button type="button" className="btn btn-link text-reset w-100 small mt-1" onClick={later}>{t('card.later')}</button>
    </dialog>
  )
}
