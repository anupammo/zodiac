'use client'
import { useEffect, useState } from 'react'

// Three concentric progress rings: Know, Align, Spirit. Values are 0..1 (null = not tracked).
export const RING_COLORS = {
  know: ['#fde68a', '#d4af37'],
  align: ['#f9a8d4', '#ec4899'],
  spirit: ['#c4b5fd', '#8b5cf6'],
}
const RINGS = [
  { key: 'know', colors: RING_COLORS.know, r: 52 },
  { key: 'align', colors: RING_COLORS.align, r: 39 },
  { key: 'spirit', colors: RING_COLORS.spirit, r: 26 },
]

export default function Rings({ values, size = 132, label }) {
  // Start empty and fill on the next frame, so the arcs draw in (instantly under Reduce Motion).
  const [drawn, setDrawn] = useState(false)
  useEffect(() => { const f = requestAnimationFrame(() => setDrawn(true)); return () => cancelAnimationFrame(f) }, [])
  return (
    <svg width={size} height={size} viewBox="0 0 120 120" className="rings" role="img" aria-label={label}>
      <defs>
        {RINGS.map(({ key, colors }) => (
          <linearGradient key={key} id={`ring-${key}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor={colors[0]} /><stop offset="1" stopColor={colors[1]} />
          </linearGradient>
        ))}
      </defs>
      {RINGS.map(({ key, r }) => {
        const v = values?.[key]
        const c = 2 * Math.PI * r
        return (
          <g key={key} transform="rotate(-90 60 60)" opacity={v == null ? 0.25 : 1}>
            <circle cx="60" cy="60" r={r} fill="none" stroke={`url(#ring-${key})`} strokeOpacity="0.18" strokeWidth="10" />
            <circle
              cx="60" cy="60" r={r} fill="none" stroke={`url(#ring-${key})`} strokeWidth="10" strokeLinecap="round"
              strokeDasharray={c} strokeDashoffset={drawn ? c * (1 - Math.min(1, v || 0)) : c} className="ring-arc"
            />
          </g>
        )
      })}
    </svg>
  )
}
