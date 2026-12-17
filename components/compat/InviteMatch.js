'use client'
import { useEffect, useState } from 'react'
import { useLocale, useTranslations } from 'next-intl'
import { Link } from '@/i18n/navigation'
import { getAllSigns } from '@/lib/zodiacData'
import { getZodiacSign } from '@/lib/zodiacLogic'
import { decodeInvite } from '@/lib/invite'
import { withRef } from '@/lib/wellness/referral'
import { localePath } from '@/lib/site'
import { track } from '@/lib/analytics'
import SignGlyph from '@/components/SignGlyph'
import CompatibilityChecker, { MatchResult, matchFor } from '@/components/CompatibilityChecker'

/** The partner's side of a compatibility invite. */
export default function InviteMatch() {
  const t = useTranslations('compatibility')
  const locale = useLocale()
  const signs = getAllSigns(locale)
  const [invite, setInvite] = useState(undefined)
  const [mine, setMine] = useState('')
  const [dob, setDob] = useState('')
  const [result, setResult] = useState(null)

  useEffect(() => {
    const read = () => {
      const v = decodeInvite(window.location.hash)
      setInvite(v)
      setResult(null)
      if (v) track('invite_open')
    }
    read()
    window.addEventListener('hashchange', read)
    return () => window.removeEventListener('hashchange', read)
  }, [])

  if (invite === undefined) return <p className="muted text-center" role="status">…</p>
  if (!invite) {
    return (
      <div className="cosmic-card-glass p-4 p-md-5 rounded-4">
        <p className="text-warning" role="alert">{t('invalidInvite')}</p>
        <CompatibilityChecker />
      </div>
    )
  }

  const theirs = signs.find((s) => s.slug === invite.sign)
  const name = invite.name || '💫'
  const minee = signs.find((s) => s.slug === mine)
  const see = (e) => {
    e.preventDefault()
    if (!mine) return
    setResult(matchFor(invite.sign, mine))
    track('invite_match')
  }
  const reply = result && t('resultShareText', { a: name, signA: theirs.name, b: t('you'), signB: minee.name, score: result.score })
  const back = typeof window !== 'undefined' ? withRef(`${window.location.origin}${localePath(locale, '/compatibility')}`) : ''

  return (
    <div className="cosmic-card-glass p-4 p-md-5 rounded-4">
      <div className="text-center mb-4">
        <SignGlyph sign={theirs} size={72} className="mb-2" />
        <h2 style={{ fontFamily: 'var(--font-heading)', fontSize: '1.6rem' }}>{t('invitedHeading', { name })}</h2>
        <p style={{ color: 'var(--color-text-muted)' }} className="mb-0">{t('invitedSub', { name, sign: theirs.name })}</p>
      </div>
      <form className="row g-3" onSubmit={see}>
        <div className="col-md-6">
          <label className="form-label-cosmic d-block mb-2" htmlFor="my-sign">{t('pickYours')}</label>
          <select id="my-sign" className="form-select form-control-cosmic" required value={mine} onChange={(e) => { setMine(e.target.value); setResult(null) }}>
            <option value="">{t('selectSign')}</option>
            {signs.map((s) => <option key={s.slug} value={s.slug}>{s.emoji} {s.name}</option>)}
          </select>
        </div>
        <div className="col-md-6">
          <label className="form-label-cosmic d-block mb-2" htmlFor="my-dob">{t('orBirthday')}</label>
          <input id="my-dob" type="date" className="form-control form-control-cosmic" value={dob} min="1900-01-01"
            onChange={(e) => { setDob(e.target.value); const s = getZodiacSign(e.target.value, locale === 'en' ? 'tropical' : 'sidereal'); if (s) { setMine(s); setResult(null) } }} />
        </div>
        <div className="col-12">
          <button type="submit" className="btn btn-gold w-100 py-3" disabled={!mine}><i className="fas fa-heart me-2" aria-hidden="true" />{t('seeMatch')}</button>
        </div>
      </form>
      {result && minee && (
        <>
          <MatchResult sign1Data={theirs} sign2Data={minee} result={result} names={[name, t('you')]} />
          <div className="d-flex flex-wrap justify-content-center gap-2 mt-3">
            <a className="btn wa-follow" href={`https://wa.me/?text=${encodeURIComponent(`${reply} ${back}`)}`} target="_blank" rel="noopener noreferrer" onClick={() => track('invite_reply', 'whatsapp')}>
              <i className="fab fa-whatsapp me-1" aria-hidden="true" />{t('sendBack', { name })}
            </a>
          </div>
          <div className="tip mt-4 justify-content-center text-center flex-column align-items-center">
            <span>{t('tryApp')}</span>
            <Link href="/today" className="btn btn-outline-cosmic btn-sm mt-2">{t('tryAppCta')}</Link>
          </div>
        </>
      )}
    </div>
  )
}
