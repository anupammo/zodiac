'use client'
import { useEffect, useRef } from 'react'
import Icon3D from '@/components/Icon3D'

// Native <dialog> sheet for level-ups and new badges.
export default function Celebration({ open, icon, tier, title, text, cta, onClose, shareLabel, onShare }) {
  const ref = useRef(null)
  const timer = useRef(null)
  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (open && !d.open) d.showModal()
    if (!open && d.open) d.close()
  }, [open])
  useEffect(() => () => clearTimeout(timer.current), [])
  // Tell the parent once the exit transition has played (it usually unmounts this sheet).
  const closed = () => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    clearTimeout(timer.current)
    timer.current = setTimeout(() => onClose?.(), reduce ? 0 : 320)
  }
  return (
    <dialog ref={ref} className="celebration" onClose={closed} aria-labelledby="celebration-title">
      <div className="celebration-glow" aria-hidden="true" />
      <Icon3D name={icon || 'trophy'} tier={tier} size={96} className="celebration-icon" />
      <h2 id="celebration-title">{title}</h2>
      <p>{text}</p>
      <form method="dialog" className="d-flex justify-content-center gap-2 flex-wrap">
        {onShare && (
          <button type="button" className="btn btn-outline-cosmic px-4" onClick={() => { ref.current?.close(); onShare() }}>
            <i className="fas fa-share-nodes me-2" aria-hidden="true" />{shareLabel}
          </button>
        )}
        <button className="btn btn-gold px-4" autoFocus>{cta}</button>
      </form>
    </dialog>
  )
}
