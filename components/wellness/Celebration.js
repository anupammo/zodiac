'use client'
import { useEffect, useRef } from 'react'
import Icon3D from '@/components/Icon3D'

// Native <dialog> sheet for level-ups and new badges.
export default function Celebration({ open, icon, tier, title, text, cta, onClose }) {
  const ref = useRef(null)
  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (open && !d.open) d.showModal()
    if (!open && d.open) d.close()
  }, [open])
  return (
    <dialog ref={ref} className="celebration" onClose={onClose} aria-labelledby="celebration-title">
      <div className="celebration-glow" aria-hidden="true" />
      <Icon3D name={icon || 'trophy'} tier={tier} size={96} className="celebration-icon" />
      <h2 id="celebration-title">{title}</h2>
      <p>{text}</p>
      <form method="dialog"><button className="btn btn-gold px-4" autoFocus>{cta}</button></form>
    </dialog>
  )
}
