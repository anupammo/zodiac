'use client'
import { useEffect, useId, useRef } from 'react'
import { useTranslations } from 'next-intl'

/**
 * A confirmation sheet in place of window.confirm: a native modal <dialog>
 * (a bottom sheet on phones). Cancel is focused first, so Return or Escape
 * never confirms by accident; the confirm button is full width and, when the
 * action is destructive, tinted as one.
 *
 * Render it as a sibling of any other dialog, never inside its <form>.
 */
export default function ConfirmSheet({ open, title, message, confirmLabel, cancelLabel, destructive = true, onConfirm, onClose }) {
  const t = useTranslations('app')
  const ref = useRef(null)
  const cancelRef = useRef(null)
  const uid = `confirm${useId().replace(/:/g, '')}`

  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (open && !d.open) { d.showModal(); cancelRef.current?.focus() }
    if (!open && d.open) d.close()
  }, [open])

  return (
    <dialog ref={ref} className="sheet confirm-sheet" aria-labelledby={`${uid}-t`} aria-describedby={message ? `${uid}-m` : undefined}
      onClose={() => onClose?.()}>
      <h2 id={`${uid}-t`} className="confirm-title">{title}</h2>
      {message && <p id={`${uid}-m`} className="confirm-text">{message}</p>}
      <div className="d-grid gap-2">
        <button type="button" className={`btn ${destructive ? 'btn-danger-soft' : 'btn-gold'} w-100`}
          onClick={() => { ref.current?.close(); onConfirm?.() }}>
          {confirmLabel}
        </button>
        <button ref={cancelRef} type="button" className="btn btn-outline-cosmic w-100" onClick={() => ref.current?.close()}>
          {cancelLabel || t('cancel')}
        </button>
      </div>
    </dialog>
  )
}
