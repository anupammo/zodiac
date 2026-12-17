'use client'
// The soft ask: an inline card on Today that offers the morning horoscope as a
// notification, only after a value moment (first profile saved, first ritual ticked,
// or Today opened on a second day), never on arrival. Only "Turn on" asks the browser.
// "Not now" hides it for 14 days; after the second time it never comes back.
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { useTranslations, useLocale } from 'next-intl'
import { actions } from '@/lib/wellness/store'
import { dayKey } from '@/lib/wellness/engine'
import { withDefaults, DEFAULT_QUIET } from '@/lib/wellness/ics'
import { track } from '@/lib/analytics'
import { intlLocale, timeOptions } from '@/i18n/routing'
import { useAnnounce } from '@/components/LiveRegion'
import { getAsk, subscribeAsk, updateAsk, askDue, noteDay, earn, later, finish, pushStatus, requestSubscription, postSubscription, claimSeen } from '@/lib/push/device'
import { morningLine, ownerOf } from './StatusSync'
import { memberSign, haptic } from './shared'

const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/
// The card offers a morning notification, so its picker stays in the morning (the same range as the timing hint).
export const MORNING_MIN = '05:00'
export const MORNING_MAX = '11:00'
export const morningTime = (v) => TIME_RE.test(v || '') && v >= MORNING_MIN && v <= MORNING_MAX

export function clockLabel(locale, hhmm) {
  const [h, m] = hhmm.split(':').map(Number)
  return new Intl.DateTimeFormat(intlLocale(locale), timeOptions(locale)).format(new Date(2000, 0, 1, h, m))
}

// `held`: Today is busy (taps still landing, or a celebration is due or open); the card waits.
export default function PushAsk({ state, held = false, onSubscribed }) {
  const t = useTranslations('pushAsk')
  const appT = useTranslations('app')
  const remT = useTranslations('reminders')
  const s = useTranslations('smart')
  const c = useTranslations('cosmic')
  const locale = useLocale()
  const announce = useAnnounce()
  const ask = useSyncExternalStore(subscribeAsk, getAsk, () => null)
  const [status, setStatus] = useState('checking')
  const [time, setTime] = useState(() => { const v = withDefaults(state.reminders).find((r) => r.id === 'morning')?.time; return morningTime(v) ? v : '07:30' })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(false)
  const [doneText, setDoneText] = useState(null)
  const shown = useRef(false)
  const cardRef = useRef(null)

  // A second distinct day on Today, or rituals logged on an earlier day (people who used Today before this card existed).
  useEffect(() => {
    const today = dayKey()
    updateAsk((a) => noteDay(a, today))
    const earlier = Object.values(state.logs || {}).some((days) => Object.keys(days || {}).some((k) => k < today))
    if (earlier) updateAsk(earn)
    pushStatus().then((st) => {
      // Only a browser that has never been asked: someone who turned notifications off, or blocked them, is not asked again.
      setStatus(st === 'off' && Notification.permission !== 'default' ? 'skip' : st)
    }).catch(() => setStatus('skip'))
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const owner = ownerOf(state)
  const sign = owner ? memberSign(owner, locale) : null
  const preview = useMemo(() => (owner?.dob ? morningLine({ s, c, member: owner, signName: sign?.name || '', key: dayKey() }) : remT('morning.body')),
    [owner?.dob, owner?.name, sign?.name, locale]) // eslint-disable-line react-hooks/exhaustive-deps

  const visible = !held && !doneText && ask && askDue(ask) && (status === 'off' || status === 'ios')
  // Count "shown" only once the card is really seen: at least half on screen, with no dialog over it.
  useEffect(() => {
    const el = cardRef.current
    if (!visible || shown.current || !el) return undefined
    const count = () => {
      if (shown.current || document.querySelector('dialog[open]')) return false
      shown.current = true
      track('push_soft_ask', status === 'ios' ? 'shown-ios' : 'shown')
      return true
    }
    if (typeof IntersectionObserver === 'undefined') { count(); return undefined }
    const io = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting && e.intersectionRatio >= 0.5) && count()) io.disconnect()
    }, { threshold: [0.5] })
    io.observe(el)
    return () => io.disconnect()
  }, [visible, status]) // eslint-disable-line react-hooks/exhaustive-deps

  if (doneText) {
    return (
      <section className="col-12" aria-labelledby="ask-title">
        <div className="glass push-ask p-3 p-md-4 d-flex align-items-center gap-3">
          <i className="fas fa-circle-check push-ask-ok" aria-hidden="true" />
          <h2 id="ask-title" className="m-0 small fw-normal">{doneText}</h2>
        </div>
      </section>
    )
  }
  if (!visible) return null

  const notNow = () => {
    updateAsk((a) => later(a))
    track('push_soft_ask', status === 'ios' ? 'later-ios' : 'later')
    announce(t('laterDone'))
    // Keep keyboard focus in a sensible place once the card is gone.
    document.getElementById('checklist-title')?.focus?.()
  }

  const turnOn = async () => {
    if (!morningTime(time)) return
    setBusy(true); setError(false)
    track('push_soft_ask', 'yes')
    try {
      const { permission, sub } = await requestSubscription()
      track('push_perm', permission === 'default' ? 'dismissed' : permission)
      if (permission === 'denied') { updateAsk(finish); setStatus('skip'); return }
      if (!sub) { updateAsk((a) => later(a)); return }
      const list = withDefaults(state.reminders).map((r) => (r.id === 'morning' ? { ...r, on: true, time } : r))
      const quiet = { ...DEFAULT_QUIET, ...(state.notify?.quiet || {}) }
      await postSubscription(sub, { list, quiet, locale })
      claimSeen() // turning reminders on is not "opened the app today": start the hourly presence window now
      actions.setReminders(list)
      actions.setNotify({ quiet })
      updateAsk(finish)
      track('push_on')
      haptic()
      const text = t('done', { time: clockLabel(locale, time) })
      setDoneText(text); announce(text)
      onSubscribed?.()
    } catch {
      setError(true)
    } finally {
      setBusy(false)
    }
  }

  if (status === 'ios') {
    return (
      <section className="col-12" aria-labelledby="ask-title" ref={cardRef}>
        <div className="glass push-ask p-3 p-md-4">
          <div className="d-flex gap-3 align-items-start">
            <i className="fas fa-bell push-ask-icon" aria-hidden="true" />
            <div className="flex-grow-1">
              <h2 id="ask-title" className="app-section-title mb-1">{t('iosTitle')}</h2>
              <p className="small mb-3">{t('iosText')}</p>
              <ol className="push-ask-steps small mb-3">
                <li><i className="fas fa-arrow-up-from-bracket me-2" aria-hidden="true" />{t('iosStep1')}</li>
                <li><i className="fas fa-square-plus me-2" aria-hidden="true" />{t('iosStep2')}</li>
                <li><i className="fas fa-bell me-2" aria-hidden="true" />{t('iosStep3')}</li>
              </ol>
              <button type="button" className="btn btn-cosmic push-ask-btn" onClick={notNow}>{t('gotIt')}</button>
            </div>
          </div>
        </div>
      </section>
    )
  }

  return (
    <section className="col-12" aria-labelledby="ask-title" aria-describedby="ask-text" ref={cardRef}>
      <div className="glass push-ask p-3 p-md-4">
        <h2 id="ask-title" className="app-section-title mb-1">{t('title', { time: clockLabel(locale, morningTime(time) ? time : '07:30') })}</h2>
        <p id="ask-text" className="small muted mb-3">{t('text')}</p>

        <figure className="push-preview mb-3" aria-label={t('previewLabel')}>
          <img src="/icons/icon-192.png" alt="" width="36" height="36" className="push-preview-icon" />
          <figcaption className="push-preview-text">
            <span className="push-preview-head"><span>ZodiacSign</span><span>{t('now')}</span></span>
            <strong className="d-block">{remT('morning.title')}</strong>
            <span className="d-block">{preview}</span>
          </figcaption>
        </figure>

        <div className="push-ask-row">
          <label htmlFor="ask-time" className="small muted">{t('timeLabel')}</label>
          <input id="ask-time" type="time" className="form-control reminder-time" value={time} min={MORNING_MIN} max={MORNING_MAX} aria-describedby="ask-range"
            aria-invalid={!morningTime(time)} onChange={(e) => setTime(e.target.value || time)} required />
        </div>
        <p id="ask-range" className={`mt-1 mb-0 ${morningTime(time) ? 'muted' : ''}`} style={{ fontSize: 'var(--fs-caption)', ...(morningTime(time) ? {} : { color: '#fca5a5' }) }}>
          {t('timeRange', { from: clockLabel(locale, MORNING_MIN), to: clockLabel(locale, MORNING_MAX) })}
        </p>
        <div className="push-ask-actions mt-3">
          <button type="button" className="btn btn-gold push-ask-btn" onClick={turnOn} disabled={busy || !morningTime(time)}>
            <i className="fas fa-bell me-2" aria-hidden="true" />{busy ? appT('pushWorking') : t('yes')}
          </button>
          <button type="button" className="btn btn-cosmic push-ask-btn" onClick={notNow} disabled={busy}>{t('later')}</button>
        </div>
        <p className="muted mt-2 mb-0" style={{ fontSize: 'var(--fs-caption)' }}>{t('fine')}</p>
        {error && <p className="small mt-2 mb-0" role="alert" style={{ color: '#fca5a5' }}>{appT('pushError')}</p>}
      </div>
    </section>
  )
}
