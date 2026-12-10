'use client'
import { useEffect, useRef } from 'react'

// Lightweight canvas confetti burst. Skipped when the user prefers reduced motion.
export default function Confetti({ fire }) {
  const ref = useRef(null)
  useEffect(() => {
    if (!fire) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const canvas = ref.current
    const ctx = canvas.getContext('2d')
    const dpr = window.devicePixelRatio || 1
    canvas.width = window.innerWidth * dpr
    canvas.height = window.innerHeight * dpr
    ctx.scale(dpr, dpr)
    const colors = ['#d4af37', '#f9a8d4', '#67e8f9', '#a78bfa', '#fbbf24', '#ffffff']
    const parts = Array.from({ length: 140 }, () => ({
      x: window.innerWidth / 2, y: window.innerHeight * 0.35,
      vx: (Math.random() - 0.5) * 14, vy: -Math.random() * 13 - 4,
      s: Math.random() * 6 + 4, r: Math.random() * Math.PI, vr: (Math.random() - 0.5) * 0.3,
      c: colors[(Math.random() * colors.length) | 0],
    }))
    let frame, t = 0
    const tick = () => {
      t++
      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight)
      for (const p of parts) {
        p.vy += 0.35; p.vx *= 0.99; p.x += p.vx; p.y += p.vy; p.r += p.vr
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r); ctx.fillStyle = p.c
        ctx.globalAlpha = Math.max(0, 1 - t / 110); ctx.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2); ctx.restore()
      }
      if (t < 110) frame = requestAnimationFrame(tick)
      else ctx.clearRect(0, 0, window.innerWidth, window.innerHeight)
    }
    tick()
    return () => cancelAnimationFrame(frame)
  }, [fire])
  return <canvas ref={ref} className="confetti-canvas" aria-hidden="true" />
}
