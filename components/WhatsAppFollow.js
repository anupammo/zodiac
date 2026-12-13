'use client'
// "Follow on WhatsApp" for the daily-horoscope channel. Shows only when
// NEXT_PUBLIC_WHATSAPP_CHANNEL_URL (en) or a per-language URL is set.
import { useTranslations, useLocale } from 'next-intl'
import { track } from '@/lib/analytics'

const CHANNELS = {
  en: process.env.NEXT_PUBLIC_WHATSAPP_CHANNEL_URL || '',
  hi: process.env.NEXT_PUBLIC_WHATSAPP_CHANNEL_URL_HI || process.env.NEXT_PUBLIC_WHATSAPP_CHANNEL_URL || '',
  bn: process.env.NEXT_PUBLIC_WHATSAPP_CHANNEL_URL_BN || process.env.NEXT_PUBLIC_WHATSAPP_CHANNEL_URL || '',
}

export const whatsappChannel = (locale) => (/^https:\/\/(www\.)?whatsapp\.com\/channel\//.test(CHANNELS[locale] || '') ? CHANNELS[locale] : '')

export default function WhatsAppFollow({ compact = false }) {
  const t = useTranslations('whatsapp')
  const locale = useLocale()
  const href = whatsappChannel(locale)
  if (!href) return null
  const link = (
    <a href={href} target="_blank" rel="noopener noreferrer" className={`btn btn-sm wa-follow ${compact ? 'mt-2 ms-sm-2' : ''}`} onClick={() => track('wa_follow')}>
      <i className="fab fa-whatsapp me-2" aria-hidden="true" />{t('follow')}
    </a>
  )
  if (compact) return link
  return (
    <aside className="glass wa-card p-3 d-flex flex-wrap align-items-center gap-3" aria-label={t('follow')}>
      <i className="fab fa-whatsapp wa-icon" aria-hidden="true" />
      <span className="flex-grow-1"><strong className="d-block">{t('title')}</strong><span className="small muted">{t('text')}</span></span>
      {link}
    </aside>
  )
}
