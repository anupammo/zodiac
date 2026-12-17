'use client'
import { useEffect, useState } from 'react'
import { useLocale, useTranslations } from 'next-intl'
import { getAllSigns } from '@/lib/zodiacData'
import { encodeInvite, cleanName } from '@/lib/invite'
import { withRef } from '@/lib/wellness/referral'
import { localePath } from '@/lib/site'
import { useWellness } from '@/lib/wellness/store'
import { activeMember, memberSign } from '@/components/wellness/shared'
import { track } from '@/lib/analytics'
import { useAnnounce } from '@/components/LiveRegion'

/** "Check with your partner": makes a link that carries your first name and sign. */
export default function CompatInvite() {
  const t = useTranslations('compatibility')
  const locale = useLocale()
  const signs = getAllSigns(locale)
  const state = useWellness()
  const [name, setName] = useState('')
  const [sign, setSign] = useState('')
  const [link, setLink] = useState('')
  const [copied, setCopied] = useState(false)
  const announce = useAnnounce()

  useEffect(() => {
    // Pre-fill from the active family profile, if there is one.
    const m = state && activeMember(state)
    if (m && !name && !sign) { setName(m.name); setSign(memberSign(m, locale)?.slug || '') }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state])

  const make = (e) => {
    e.preventDefault()
    if (!sign) return
    const url = withRef(`${window.location.origin}${localePath(locale, '/compatibility/invite')}`)
    setLink(`${url}#${encodeInvite({ name, sign })}`)
    setCopied(false)
    announce(t('inviteReady'))
    track('invite_create')
  }
  const text = t('inviteShareText', { name: cleanName(name) || '💫' })
  const share = async () => {
    try { await navigator.share({ title: t('inviteTitle'), text, url: link }); track('ref_share', 'invite') } catch { /* cancelled */ }
  }
  const copy = async () => {
    try { await navigator.clipboard.writeText(link); setCopied(true); announce(t('copied')) } catch { /* ignore */ }
  }

  return (
    <section className="cosmic-card-glass p-4 p-md-5 rounded-4 mt-4" aria-labelledby="invite-title">
      <div className="text-center mb-3">
        <div style={{ fontSize: '2.2rem' }} aria-hidden="true">💌</div>
        <h2 id="invite-title" style={{ fontFamily: 'var(--font-heading)', fontSize: '1.5rem' }}>{t('inviteTitle')}</h2>
        <p style={{ color: 'var(--color-text-muted)' }} className="mb-0">{t('inviteText')}</p>
      </div>
      <form className="row g-3" onSubmit={make}>
        <div className="col-md-6">
          <label className="form-label-cosmic d-block mb-2" htmlFor="inv-name">{t('inviteName')}</label>
          <input id="inv-name" className="form-control form-control-cosmic" maxLength={24} value={name} onChange={(e) => { setName(e.target.value); setLink('') }} aria-describedby="inv-name-hint" autoComplete="given-name" />
          <small id="inv-name-hint" style={{ color: 'var(--color-text-muted)' }}>{t('inviteNameHint')}</small>
        </div>
        <div className="col-md-6">
          <label className="form-label-cosmic d-block mb-2" htmlFor="inv-sign">{t('inviteSign')}</label>
          <select id="inv-sign" className="form-select form-control-cosmic" required value={sign} onChange={(e) => { setSign(e.target.value); setLink('') }}>
            <option value="">{t('selectSign')}</option>
            {signs.map((s) => <option key={s.slug} value={s.slug}>{s.emoji} {s.name}</option>)}
          </select>
        </div>
        <div className="col-12">
          <button type="submit" className="btn btn-gold w-100 py-2" disabled={!sign}>
            <i className="fas fa-link me-2" aria-hidden="true" />{t('makeInvite')}
          </button>
        </div>
      </form>
      {link && (
        <div className="mt-3">
          <p className="mb-2"><strong>{t('inviteReady')}</strong></p>
          <input className="form-control form-control-cosmic mb-2 invite-link" readOnly value={link} aria-label={t('inviteReady')} onFocus={(e) => e.target.select()} />
          <div className="d-flex flex-wrap gap-2">
            <a className="btn btn-sm wa-follow" href={`https://wa.me/?text=${encodeURIComponent(`${text} ${link}`)}`} target="_blank" rel="noopener noreferrer" onClick={() => track('ref_share', 'invite_wa')}>
              <i className="fab fa-whatsapp me-1" aria-hidden="true" />{t('sendWhatsApp')}
            </a>
            {typeof navigator !== 'undefined' && navigator.share && <button type="button" className="btn btn-sm btn-cosmic" onClick={share}><i className="fas fa-share-nodes me-1" aria-hidden="true" />{t('shareLink')}</button>}
            <button type="button" className="btn btn-sm btn-outline-cosmic" onClick={copy}><i className={`fas ${copied ? 'fa-check' : 'fa-copy'} me-1`} aria-hidden="true" />{copied ? t('copied') : t('copyLink')}</button>
          </div>
        </div>
      )}
    </section>
  )
}
