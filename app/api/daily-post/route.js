import { getAllSigns } from '@/lib/zodiacData'
import { getDailyHoroscope } from '@/lib/dailyHoroscope'
import { localePath, siteUrl } from '@/lib/site'
import en from '@/messages/en.json'
import hi from '@/messages/hi.json'
import bn from '@/messages/bn.json'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const MESSAGES = { en, hi, bn }

// Ready-to-paste daily post for the WhatsApp channel (and Telegram, etc.):
// GET /api/daily-post?lang=hi[&date=YYYY-MM-DD]. Same content as the public horoscope page.
export async function GET(request) {
  const q = new URL(request.url).searchParams
  const lang = MESSAGES[q.get('lang')] ? q.get('lang') : 'en'
  const m = MESSAGES[lang].whatsapp
  const dateParam = q.get('date')
  const date = /^\d{4}-\d{2}-\d{2}$/.test(dateParam || '') ? new Date(`${dateParam}T06:00:00Z`) : new Date()
  const day = new Intl.DateTimeFormat(lang === 'en' ? 'en-IN' : `${lang}-IN`, { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Asia/Kolkata' }).format(date)
  const num = new Intl.NumberFormat(lang === 'en' ? 'en-IN' : `${lang}-IN`, { useGrouping: false })
  const link = `${siteUrl}${localePath(lang, '/horoscope')}?source=wa`
  const lines = [`✨ *${m.postTitle}* · ${day}`, '']
  for (const sign of getAllSigns(lang)) {
    const h = getDailyHoroscope(sign.slug, date, lang)
    const first = h.daily.general.split(/(?<=[.!?।])\s/)[0]
    // Today's lucky colour and number from the sign kit (the same values as the sign page).
    const luck = `🎨 ${MESSAGES[lang].cosmic.colors[h.daily.luckyColorKey]} · 🔢 ${num.format(h.daily.luckyNumber)}`
    lines.push(`${sign.emoji} *${sign.name}*: ${first} ${luck}`)
  }
  lines.push('', `${m.postMore} 👉 ${link}`, `${m.postApp} 👉 ${siteUrl}${localePath(lang, '/today')}?source=wa`)
  return new Response(lines.join('\n'), { headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'public, max-age=1800' } })
}
