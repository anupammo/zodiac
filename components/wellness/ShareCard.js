'use client'
// Shareable achievement cards, drawn on the phone with <canvas>:
// 1080×1920 (Stories / WhatsApp status) or 1080×1080 (posts).
import { useEffect, useRef, useState } from 'react'
import { useTranslations, useLocale } from 'next-intl'
import { absoluteUrl } from '@/lib/seo'
import { siteUrl } from '@/lib/site'
import { withRef } from '@/lib/wellness/referral'
import { track } from '@/lib/analytics'
import { RING_COLORS } from './Rings'
import { intlLocale } from '@/i18n/routing'

// Font families come from next/font (self-hosted, hashed names exposed as CSS variables).
const cssVar = (name, fallback) => {
  try { return getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback } catch { return fallback }
}
function fontsFor(locale) {
  const cinzel = cssVar('--ff-cinzel', '"Cinzel"'), nunito = cssVar('--ff-nunito', '"Nunito"')
  const script = locale === 'hi' ? cssVar('--ff-deva', '"Noto Sans Devanagari"') : locale === 'bn' ? cssVar('--ff-beng', '"Noto Sans Bengali"') : null
  const en = { head: `${cinzel}, Georgia, serif`, body: `${nunito}, system-ui, sans-serif` }
  return { en, cur: script ? { head: `${script}, system-ui, sans-serif`, body: `${script}, system-ui, sans-serif` } : en }
}

function fitText(ctx, text, maxWidth, size, weight, family) {
  let s = size
  do { ctx.font = `${weight} ${s}px ${family}`; s -= 4 } while (ctx.measureText(text).width > maxWidth && s > 24)
}

/** Draws the card. data: { name, emoji, color, headline, sub, rings: {know,align,spirit} | week: [{key,done,total,perfect,frozen}], stats: [[value,label],...] } */
export async function drawCard(canvas, data, { format, locale, labels, url }) {
  const W = 1080, H = format === 'story' ? 1920 : 1080
  canvas.width = W; canvas.height = H
  const ctx = canvas.getContext('2d')
  const fonts = fontsFor(locale)
  const f = fonts.cur
  // Fonts are split by script, so make sure the ones the card uses are loaded.
  try {
    const sample = locale === 'hi' ? 'अ' : locale === 'bn' ? 'অ' : 'A'
    await Promise.all([`700 48px ${fonts.en.head}`, `600 34px ${fonts.en.body}`, `700 48px ${f.head}`, `400 34px ${f.body}`].map((q) => document.fonts.load(q, sample === 'A' ? 'A' : sample + 'A')))
    await document.fonts.ready
  } catch { /* ignore */ }

  // Background: deep space gradient, glows and stars
  const g = ctx.createLinearGradient(0, 0, W, H)
  g.addColorStop(0, '#0d0221'); g.addColorStop(0.55, '#1a0533'); g.addColorStop(1, '#3b1478')
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H)
  for (const [x, y, r, c] of [[W * 0.15, H * 0.12, 420, 'rgba(139,92,246,0.35)'], [W * 0.9, H * 0.55, 480, 'rgba(14,165,233,0.18)'], [W * 0.5, H * 0.95, 520, 'rgba(212,175,55,0.18)']]) {
    const rg = ctx.createRadialGradient(x, y, 0, x, y, r); rg.addColorStop(0, c); rg.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.fillStyle = rg; ctx.fillRect(0, 0, W, H)
  }
  let seed = 7
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
  for (let i = 0; i < 160; i++) { ctx.fillStyle = `rgba(255,255,255,${0.2 + rnd() * 0.6})`; ctx.beginPath(); ctx.arc(rnd() * W, rnd() * H, rnd() * 2.2 + 0.4, 0, Math.PI * 2); ctx.fill() }

  // Brand
  const logo = new Image(); logo.src = '/icons/icon-192.png'
  await new Promise((r) => { logo.onload = r; logo.onerror = r })
  const top = format === 'story' ? 120 : 70
  if (logo.complete && logo.naturalWidth) ctx.drawImage(logo, W / 2 - 150, top - 8, 64, 64)
  ctx.fillStyle = '#d4af37'; ctx.font = `700 48px ${fonts.en.head}`; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'
  ctx.fillText('ZodiacSign', W / 2 - 70, top + 24)

  // Avatar
  const ay = format === 'story' ? 420 : 250, ar = format === 'story' ? 130 : 100
  const ag = ctx.createRadialGradient(W / 2 - ar / 3, ay - ar / 3, ar / 4, W / 2, ay, ar)
  ag.addColorStop(0, '#ffffff55'); ag.addColorStop(0.25, data.color || '#7c3aed'); ag.addColorStop(1, '#1a0533')
  ctx.fillStyle = ag; ctx.beginPath(); ctx.arc(W / 2, ay, ar, 0, Math.PI * 2); ctx.fill()
  ctx.strokeStyle = 'rgba(212,175,55,0.8)'; ctx.lineWidth = 6; ctx.stroke()
  ctx.textAlign = 'center'; ctx.font = `${Math.round(ar * 1.05)}px "Noto Color Emoji", "Apple Color Emoji", "Segoe UI Emoji", sans-serif`
  ctx.fillText(data.emoji || '✦', W / 2, ay + 6)
  ctx.fillStyle = '#ffffff'; fitText(ctx, data.name, W - 160, 64, 700, f.body); ctx.fillText(data.name, W / 2, ay + ar + 70)

  // Headline in gold gradient
  const hy = ay + ar + (format === 'story' ? 210 : 165)
  const hg = ctx.createLinearGradient(W * 0.2, 0, W * 0.8, 0)
  hg.addColorStop(0, '#fde68a'); hg.addColorStop(0.5, '#d4af37'); hg.addColorStop(1, '#f472b6')
  ctx.fillStyle = hg; fitText(ctx, data.headline, W - 120, format === 'story' ? 104 : 84, 800, f.head); ctx.fillText(data.headline, W / 2, hy)
  if (data.sub) { ctx.fillStyle = '#d8ccf5'; fitText(ctx, data.sub, W - 160, 44, 600, f.body); ctx.fillText(data.sub, W / 2, hy + (format === 'story' ? 90 : 72)) }

  // Week bars (recap) or rings, story only
  let y = hy + (format === 'story' ? 200 : 140)
  if (format === 'story' && data.week) {
    const bw = 96, gap = 34, bh = 330, x0 = (W - (7 * bw + 6 * gap)) / 2, base = y + 40 + bh
    const wd = new Intl.DateTimeFormat(intlLocale(locale), { weekday: 'narrow' })
    data.week.forEach((d, i) => {
      const x = x0 + i * (bw + gap)
      ctx.fillStyle = 'rgba(255,255,255,0.08)'; ctx.beginPath(); ctx.roundRect(x, base - bh, bw, bh, 26); ctx.fill()
      const v = d.total ? Math.min(1, d.done / d.total) : 0
      if (v > 0 || d.frozen) {
        const h = Math.max(34, bh * (d.frozen && !v ? 0.25 : v))
        const bg = ctx.createLinearGradient(0, base - h, 0, base)
        if (d.perfect) { bg.addColorStop(0, '#fde68a'); bg.addColorStop(1, '#d4af37') }
        else if (d.frozen && !v) { bg.addColorStop(0, '#bae6fd'); bg.addColorStop(1, '#38bdf8') }
        else { bg.addColorStop(0, '#c4b5fd'); bg.addColorStop(1, '#7c3aed') }
        ctx.fillStyle = bg; ctx.beginPath(); ctx.roundRect(x, base - h, bw, h, 26); ctx.fill()
      }
      const [yy, mm, dd] = d.key.split('-').map(Number)
      ctx.fillStyle = '#c9b8ee'; ctx.font = `700 34px ${f.body}`; ctx.fillText(wd.format(new Date(yy, mm - 1, dd)), x + bw / 2, base + 46)
    })
    y = base + 110
  } else if (format === 'story' && data.rings) {
    const cx = W / 2, cy = y + 190
    ;[['know', 170, RING_COLORS.know], ['align', 128, RING_COLORS.align], ['spirit', 86, RING_COLORS.spirit]].forEach(([k, r, [c1, c2]]) => {
      ctx.lineWidth = 34; ctx.lineCap = 'round'
      ctx.strokeStyle = 'rgba(255,255,255,0.1)'; ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke()
      const v = Math.max(0.02, Math.min(1, data.rings[k] || 0))
      const rg = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r); rg.addColorStop(0, c1); rg.addColorStop(1, c2)
      ctx.strokeStyle = rg; ctx.beginPath(); ctx.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + v * Math.PI * 2); ctx.stroke()
    })
    y = cy + 260
  }

  // Stat pills
  const n = data.stats.length, pw = 290, gap = 30, px0 = (W - (n * pw + (n - 1) * gap)) / 2
  data.stats.forEach(([value, label], i) => {
    const x = px0 + i * (pw + gap)
    ctx.fillStyle = 'rgba(255,255,255,0.08)'; ctx.strokeStyle = 'rgba(212,175,55,0.35)'; ctx.lineWidth = 2
    ctx.beginPath(); ctx.roundRect(x, y, pw, 170, 36); ctx.fill(); ctx.stroke()
    ctx.fillStyle = '#ffffff'; ctx.font = `800 64px ${f.body}`; ctx.fillText(typeof value === 'number' ? new Intl.NumberFormat(intlLocale(locale)).format(value) : String(value), x + pw / 2, y + 70)
    ctx.fillStyle = '#c9b8ee'; fitText(ctx, label, pw - 30, 32, 600, f.body); ctx.fillText(label, x + pw / 2, y + 128)
  })

  // Call to action
  const by = H - (format === 'story' ? 210 : 120)
  ctx.fillStyle = '#d4af37'; ctx.beginPath(); ctx.roundRect(W / 2 - 400, by - 60, 800, 120, 60); ctx.fill()
  ctx.fillStyle = '#1a0533'; fitText(ctx, labels.cta, 720, 46, 800, f.body); ctx.fillText(labels.cta, W / 2, by)
  ctx.fillStyle = '#c9b8ee'; ctx.font = `600 34px ${fonts.en.body}`; ctx.fillText(url.replace(/^https?:\/\//, '').replace(/\/$/, ''), W / 2, by + (format === 'story' ? 110 : 95))
  if (format === 'story') { ctx.fillStyle = '#a78bfa'; fitText(ctx, labels.tagline, W - 200, 36, 600, f.body); ctx.fillText(labels.tagline, W / 2, top + 100) }
}

/** Dialog with preview, format switch, native share and download. */
export default function ShareCardSheet({ open, data, onClose }) {
  const t = useTranslations('shareCard')
  const common = useTranslations('common')
  const locale = useLocale()
  const ref = useRef(null)
  const canvasRef = useRef(null)
  const [format, setFormat] = useState('story')
  const [canShareFiles, setCanShareFiles] = useState(false)
  const page = typeof window !== 'undefined' ? absoluteUrl(locale, '').replace(siteUrl, window.location.origin) : ''
  const url = page
  const link = typeof window !== 'undefined' && open ? withRef(page) : page

  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (open && !d.open) d.showModal()
    if (!open && d.open) d.close()
  }, [open])

  useEffect(() => {
    if (!open || !data || !canvasRef.current) return
    if (format === 'story') track('card_open', data.week ? 'recap' : data.kind || 'progress')
    drawCard(canvasRef.current, data, { format, locale, labels: { cta: t('cta'), tagline: t('tagline') }, url })
    try {
      const probe = new File([new Blob(['x'], { type: 'image/png' })], 'x.png', { type: 'image/png' })
      setCanShareFiles(Boolean(navigator.canShare?.({ files: [probe] })))
    } catch { setCanShareFiles(false) }
  }, [open, data, format, locale]) // eslint-disable-line react-hooks/exhaustive-deps

  const blob = () => new Promise((r) => canvasRef.current.toBlob(r, 'image/png'))
  const fileName = `zodiacsign-${format}.png`
  const share = async () => {
    const file = new File([await blob()], fileName, { type: 'image/png' })
    track('card_share', format)
    try { await navigator.share({ files: [file], text: `${t('shareText')} ${link}`, title: 'ZodiacSign' }) } catch { /* cancelled */ }
  }
  const download = async () => {
    track('card_download', format)
    const href = URL.createObjectURL(await blob())
    const a = Object.assign(document.createElement('a'), { href, download: fileName })
    document.body.appendChild(a); a.click(); a.remove()
    setTimeout(() => URL.revokeObjectURL(href), 1000)
  }

  return (
    <dialog ref={ref} className="sheet share-sheet" onClose={onClose} aria-labelledby="share-card-title">
      <div className="d-flex justify-content-between align-items-center mb-3">
        <h2 id="share-card-title" className="app-section-title m-0">{t('title')}</h2>
        <div className="zodiac-toggle" role="group">
          {['story', 'square'].map((f) => (
            <button key={f} type="button" className={format === f ? 'active' : ''} aria-pressed={format === f} onClick={() => setFormat(f)}>{t(f)}</button>
          ))}
        </div>
      </div>
      <canvas ref={canvasRef} className={`share-canvas ${format}`} role="img" aria-label={t('preview')} />
      <div className="d-flex flex-wrap gap-2 justify-content-center mt-3">
        {canShareFiles && <button type="button" className="btn btn-gold px-4" style={{ color: '#1a0533' }} onClick={share}><i className="fas fa-share-nodes me-2" aria-hidden="true" />{t('share')}</button>}
        <button type="button" className={`btn ${canShareFiles ? 'btn-outline-cosmic' : 'btn-gold'} px-4`} style={canShareFiles ? undefined : { color: '#1a0533' }} onClick={download}><i className="fas fa-download me-2" aria-hidden="true" />{t('download')}</button>
        <form method="dialog"><button className="btn btn-outline-secondary px-3" aria-label={common('close')}><span aria-hidden="true">✕</span></button></form>
      </div>
    </dialog>
  )
}
