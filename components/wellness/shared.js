'use client'
import { useEffect } from 'react'
import { useTranslations, useLocale } from 'next-intl'
import { useSaveStatus } from '@/lib/wellness/store'
import { useAnnounce } from '@/components/LiveRegion'
import { getZodiacSign } from '@/lib/zodiacLogic'
import { getSignBySlug } from '@/lib/zodiacData'
import SignGlyph from '@/components/SignGlyph'
import { intlLocale } from '@/i18n/routing'

export const COLORS = ['#7c3aed', '#db2777', '#ea580c', '#d4a017', '#16a34a', '#0891b2', '#2563eb', '#475569']
// Names for COLORS, in the same order (keys under app.colors).
export const COLOR_NAMES = ['violet', 'pink', 'orange', 'gold', 'green', 'teal', 'blue', 'slate']

export function memberSign(member, locale) {
  const slug = getZodiacSign(member.dob, member.system || 'tropical')
  return slug ? getSignBySlug(slug, locale) : null
}

export function activeMember(state) {
  return state.members.find((m) => m.id === state.activeId) || state.members[0] || null
}

export function haptic(ms = 12) {
  try { navigator.vibrate?.(ms) } catch { /* unsupported */ }
}

export function Avatar({ member, size = 'md' }) {
  const locale = useLocale()
  const sign = memberSign(member, locale)
  return (
    <span className={`avatar ${size === 'lg' ? 'avatar-lg' : ''}`} style={{ '--avatar': member.color || COLORS[0] }} aria-hidden="true">
      {sign ? <SignGlyph sign={sign} size={size === 'lg' ? 64 : 34} className="avatar-art" /> : (member.name?.[0] || '✦')}
    </span>
  )
}

/** Horizontal chip switcher for family members. */
export function MemberStrip({ state, onSelect, trailing }) {
  const t = useTranslations('app')
  const active = activeMember(state)
  return (
    <div className="member-strip" role="group" aria-label={t('switchMember')}>
      {state.members.map((m) => (
        <button key={m.id} type="button" className="member-chip" aria-pressed={m.id === active?.id} onClick={() => { haptic(); onSelect(m.id) }}>
          <Avatar member={m} />
          {m.name}
        </button>
      ))}
      {trailing}
    </div>
  )
}

export function useFormat() {
  const locale = useLocale()
  const nf = new Intl.NumberFormat(intlLocale(locale), { maximumFractionDigits: 1 })
  const df = new Intl.DateTimeFormat(intlLocale(locale), { day: 'numeric', month: 'short', year: 'numeric' })
  return {
    num: (n) => nf.format(n),
    date: (key) => { const [y, m, d] = key.split('-').map(Number); return df.format(new Date(y, m - 1, d)) },
  }
}

export function Disclaimer() {
  const t = useTranslations('app')
  return (
    <p className="muted small mt-4 mb-0 d-flex gap-2">
      <i className="fas fa-circle-info mt-1" aria-hidden="true" />
      <span>{t('disclaimer')} {t('privacyNote')}</span>
    </p>
  )
}

/** Non-blocking notice while saves to this phone fail; spoken once through the shared live region. */
export function SaveNotice() {
  const failed = useSaveStatus()
  const t = useTranslations('app')
  const announce = useAnnounce()
  useEffect(() => { if (failed) announce(t('saveFailed')) }, [failed]) // eslint-disable-line react-hooks/exhaustive-deps
  if (!failed) return null
  return (
    <p className="save-notice small d-flex align-items-start gap-2 mb-3">
      <i className="fas fa-triangle-exclamation mt-1" aria-hidden="true" />
      <span>{t('saveFailed')}</span>
    </p>
  )
}
