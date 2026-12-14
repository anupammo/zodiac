'use client'
import { useEffect, useState } from 'react'
import { useLocale, useTranslations } from 'next-intl'
import { track } from '@/lib/analytics'

const KINDS = ['idea', 'problem', 'content', 'language', 'other']
const FACES = ['😞', '🙁', '😐', '🙂', '🤩']
const SOURCE_RE = /^[a-z0-9-]{1,32}$/

export default function FeedbackForm() {
  const t = useTranslations('feedback')
  const locale = useLocale()
  const [rating, setRating] = useState(0)
  const [kind, setKind] = useState('idea')
  const [message, setMessage] = useState('')
  const [contact, setContact] = useState('')
  const [website, setWebsite] = useState('')
  const [source, setSource] = useState('')
  const [state, setState] = useState('idle') // idle | sending | sent | error | busy

  useEffect(() => {
    const from = new URLSearchParams(window.location.search).get('from') || ''
    if (SOURCE_RE.test(from)) setSource(from)
  }, [])

  async function submit(e) {
    e.preventDefault()
    if (message.trim().length < 3) return
    setState('sending')
    try {
      const res = await fetch('/api/feedback', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ locale, rating: rating || undefined, kind, message, contact, source, website }),
      })
      if (res.ok) { setState('sent'); track('feedback_send', kind); return }
      setState(res.status === 429 ? 'busy' : 'error')
    } catch {
      setState('error')
    }
  }

  if (state === 'sent') {
    return (
      <div className="glass p-3 p-md-4 text-center" role="status">
        <div style={{ fontSize: '2.5rem' }} aria-hidden="true">🙏</div>
        <h2 className="h4 mt-2">{t('thanks')}</h2>
        <p className="muted mb-3">{t('thanksSub')}</p>
        <button type="button" className="btn btn-outline-light btn-sm" onClick={() => { setMessage(''); setRating(0); setState('idle') }}>{t('another')}</button>
      </div>
    )
  }

  return (
    <form className="glass p-3 p-md-4 feedback-form" onSubmit={submit} noValidate={false}>
      <fieldset className="mb-4">
        <legend className="form-label h6">{t('ratingLabel')}</legend>
        <div className="d-flex gap-2 flex-wrap" role="radiogroup" aria-label={t('ratingLabel')}>
          {FACES.map((f, i) => (
            <button key={i} type="button" role="radio" aria-checked={rating === i + 1} aria-label={t(`rating${i + 1}`)}
              className={`fb-face ${rating === i + 1 ? 'active' : ''}`} onClick={() => setRating(i + 1)}>
              <span aria-hidden="true">{f}</span>
            </button>
          ))}
        </div>
      </fieldset>
      <div className="mb-3">
        <label htmlFor="fb-kind" className="form-label">{t('kindLabel')}</label>
        <select id="fb-kind" className="form-select" value={kind} onChange={(e) => setKind(e.target.value)}>
          {KINDS.map((k) => <option key={k} value={k}>{t(`kind.${k}`)}</option>)}
        </select>
      </div>
      <div className="mb-3">
        <label htmlFor="fb-message" className="form-label">{t('messageLabel')}</label>
        <textarea id="fb-message" className="form-control" rows={5} maxLength={1500} required minLength={3}
          placeholder={t('messagePlaceholder')} value={message} onChange={(e) => setMessage(e.target.value)} />
        <div className="form-text muted text-end">{message.length}/1500</div>
      </div>
      <div className="mb-3">
        <label htmlFor="fb-contact" className="form-label">{t('contactLabel')}</label>
        <input id="fb-contact" className="form-control" maxLength={120} autoComplete="email"
          value={contact} onChange={(e) => setContact(e.target.value)} aria-describedby="fb-contact-hint" />
        <div id="fb-contact-hint" className="form-text muted">{t('contactHint')}</div>
      </div>
      {/* Honeypot: hidden from people and screen readers. */}
      <div aria-hidden="true" style={{ position: 'absolute', left: '-10000px', width: 1, height: 1, overflow: 'hidden' }}>
        <label htmlFor="fb-website">Website</label>
        <input id="fb-website" tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} />
      </div>
      {(state === 'error' || state === 'busy') && (
        <p className="text-warning small" role="alert">{t(state === 'busy' ? 'busy' : 'error')}</p>
      )}
      <button type="submit" className="btn btn-cosmic px-4" disabled={state === 'sending' || message.trim().length < 3}>
        <i className="fas fa-paper-plane me-2" aria-hidden="true" />{t(state === 'sending' ? 'sending' : 'send')}
      </button>
      <p className="small muted mt-3 mb-0">{t('privacyNote')}</p>
    </form>
  )
}
