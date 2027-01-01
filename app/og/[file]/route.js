import { ImageResponse } from 'next/og'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { getAllSlugs, getSignBySlug } from '@/lib/zodiacData'
import { SKY_SLUGS } from '@/lib/sky/explainers'
import { skyTeaser } from '@/lib/sky/content'
import { YEARS } from '@/lib/yearly/years'

// Yearly forecast cards (docs/YEARLY_2027.md "OG images"): /og/horoscope-2027.png (Western
// hub), /og/horoscope-2027-<sign>.png, /og/rashifal-2027.png (Vedic hub), /og/rashifal-2027-<sign>.png.
const RASHI = { aries: 'Mesha', taurus: 'Vrishabha', gemini: 'Mithuna', cancer: 'Karka', leo: 'Simha', virgo: 'Kanya', libra: 'Tula', scorpio: 'Vrishchika', sagittarius: 'Dhanu', capricorn: 'Makara', aquarius: 'Kumbha', pisces: 'Meena' }
const YEARLY = YEARS.flatMap((y) => ['horoscope', 'rashifal'].flatMap((root) => [`${root}-${y}`, ...getAllSlugs().map((s) => `${root}-${y}-${s}`)]))
function yearlyCard(slug) {
  const m = /^(horoscope|rashifal)-(\d{4})(?:-([a-z]+))?$/.exec(slug)
  if (!m || !YEARLY.includes(slug)) return null
  const [, root, year, sign] = m
  const vedic = root === 'rashifal'
  const s = sign ? getSignBySlug(sign, 'en') : null
  return {
    art: s ? `signs/${sign}.png` : 'maskable_icon_x512.png',
    eyebrow: vedic ? `Vedic rashifal ${year}` : `Yearly horoscope ${year}`,
    title: s ? `${vedic ? RASHI[sign] : s.name} ${year}` : vedic ? `Rashifal ${year}` : `Horoscope ${year}`,
    subtitle: s ? (vedic ? `${s.name} · month by month · sidereal` : `${s.dates.tropical} · month by month`) : 'All 12 signs · month by month',
  }
}

// Static 1200×630 share images: /og/default.png, /og/<sign>.png and /og/<sky explainer>.png.
// The ".png" in the path keeps these URLs outside the locale middleware.
// Text is Latin-only because the built-in image font has no Devanagari/Bengali glyphs.
export const dynamic = 'force-static'

export function generateStaticParams() {
  return [{ file: 'default.png' }, ...getAllSlugs().map((slug) => ({ file: `${slug}.png` })), ...SKY_SLUGS.map((slug) => ({ file: `${slug}.png` })), ...YEARLY.map((slug) => ({ file: `${slug}.png` }))]
}

const size = { width: 1200, height: 630 }

async function dataUrl(path) {
  const buf = await readFile(join(process.cwd(), 'public', path))
  return `data:image/png;base64,${buf.toString('base64')}`
}

export async function GET(_req, { params }) {
  const { file } = await params
  const slug = file.replace(/\.png$/, '')
  const sign = slug === 'default' ? null : getSignBySlug(slug, 'en')
  const sky = SKY_SLUGS.includes(slug) ? skyTeaser(slug, 'en') : null
  const year = sign || sky ? null : yearlyCard(slug)
  if (slug !== 'default' && !sign && !sky && !year) return new Response('Not found', { status: 404 })

  const art = await dataUrl(sign ? `signs/${slug}.png` : year ? year.art : 'maskable_icon_x512.png')
  const title = sign ? sign.name : sky ? sky.title : year ? year.title : 'ZodiacSign'
  const subtitle = sign ? `${sign.dates.tropical} · ${sign.element} · ${sign.planet}` : sky ? sky.short : year ? year.subtitle : 'Zodiac signs · Daily horoscope · Compatibility'

  return new ImageResponse(
    (
      <div
        style={{
          width: '100%', height: '100%', display: 'flex', alignItems: 'center', padding: '0 80px', gap: 60,
          background: 'linear-gradient(135deg, #0d0221 0%, #1a0533 50%, #2d1066 100%)', color: '#fff',
        }}
      >
        <img src={art} width={380} height={380} style={{ borderRadius: 40 }} />
        <div style={{ display: 'flex', flexDirection: 'column', flex: 1 }}>
          <div style={{ fontSize: 28, color: '#d4af37', letterSpacing: 6, textTransform: 'uppercase' }}>
            {sign ? 'Zodiac sign' : sky ? 'In the sky · IST' : year ? year.eyebrow : 'Know your cosmic identity'}
          </div>
          <div style={{ fontSize: sign ? 110 : sky ? 64 : year ? 88 : 96, fontWeight: 700, lineHeight: 1.05, marginTop: 10 }}>{title}</div>
          <div style={{ fontSize: 32, color: '#c9b8ee', marginTop: 20 }}>{subtitle}</div>
          <div style={{ fontSize: 26, color: '#d4af37', marginTop: 50 }}>ZodiacSign · English · Hindi · Bengali</div>
        </div>
      </div>
    ),
    size
  )
}
