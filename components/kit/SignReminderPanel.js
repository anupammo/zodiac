'use client'
// The sign reminder settings panel (lazy chunk; opened from SignReminder by a tap).
// States: checking → ask | ios | denied | unsupported | on (this sign) | other (notifications
// already on without this sign) → done. Only "Turn on" calls Notification.requestPermission().
// What it turns on: the morning reminder at the chosen time (05:00–11:00) and the sky alert
// (08:15, only on event days, merged into the morning). The server stores the sign's slug
// with the subscription and writes that sign's line each morning (docs/PUSH.md "Sign reminders").
// A device with a Today profile keeps one subscription: Today's reminder list stays in step
// (lib/wellness/store is loaded only for such devices), and its profile line still comes first.
// Turning on from here (no subscription yet) switches on only the morning and the sky alert, also
// on a profile device, and remembers Today's saved list so turning off can put it back.
import { useEffect, useRef, useState } from 'react'
import { useTranslations, useLocale } from 'next-intl'
import { Link } from '@/i18n/navigation'
import { pushStatus, requestSubscription, subscribeBody, claimSeen, updateAsk, finish, currentSubscription } from '@/lib/push/device'
import { readSignPush, writeSignPush } from '@/lib/push/signRecord'
import { hasTodayProfile, stopSignPush } from '@/lib/push/signActions'
import { signLine, colorInLine } from '@/lib/push/signLine'
import { MORNING_MIN, MORNING_MAX, morningTime, clockLabel } from '@/lib/clock'
import { withDefaults, DEFAULT_QUIET } from '@/lib/wellness/ics'
import { getMySign, setMySign } from '@/lib/mySign'
import { track } from '@/lib/analytics'
import { useAnnounce } from '@/components/LiveRegion'
import WhatsAppFollow, { whatsappChannel } from '@/components/WhatsAppFollow'

const SKY_TIME = '08:15'
function inQuiet(t, q) {
  if (!q?.on || !q.start || !q.end || q.start === q.end) return false
  return q.start < q.end ? t >= q.start && t < q.end : t >= q.start || t < q.end
}
// An early reminder (e.g. 06:00) must not be silenced by the default quiet hours (until 07:00).
const clampQuiet = (q, t) => (inQuiet(t, q) ? { ...q, end: t } : q)

// `fresh`: a new subscription made by this panel. On a profile device the list is Today's own shape
// (every kind), with only the morning and the sky alert on; `prev` is Today's saved state before.
// Otherwise (changing the time) Today's saved list is kept and only the morning time changes.
const ONLY = new Set(['morning', 'sky'])
async function reminderSet(time, fresh = false) {
  if (hasTodayProfile()) {
    const store = await import('@/lib/wellness/store')
    const s = store.getState()
    const list = withDefaults(s.reminders).map((r) => {
      if (r.id === 'morning') return { ...r, on: true, time }
      return fresh ? { ...r, on: ONLY.has(r.id) } : r
    })
    const prev = fresh ? { r: Array.isArray(s.reminders) ? s.reminders : null, q: s.notify?.quiet || null } : undefined
    return { list, quiet: clampQuiet({ ...DEFAULT_QUIET, ...(s.notify?.quiet || {}) }, time), store, prev }
  }
  return { list: [{ id: 'morning', time, on: true }, { id: 'sky', time: SKY_TIME, on: true }], quiet: clampQuiet({ ...DEFAULT_QUIET }, time), store: null }
}

async function todayMorningTime() {
  if (!hasTodayProfile()) return null
  const s = (await import('@/lib/wellness/store')).getState()
  const m = withDefaults(s.reminders).find((r) => r.id === 'morning')
  return m?.on && morningTime(m.time) ? m.time : null
}

const postJson = (path, body) => fetch(path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })

export default function SignReminderPanel({ slug, name, surface, preview, onClose }) {
  const k = useTranslations('kit.signPush')
  const kit = useTranslations('kit')
  const a = useTranslations('pushAsk')
  const app = useTranslations('app')
  const rem = useTranslations('reminders')
  const locale = useLocale()
  const announce = useAnnounce()
  const [state, setState] = useState('checking')
  const [time, setTime] = useState(() => { const v = readSignPush()?.time; return morningTime(v) ? v : '07:30' })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(false)
  const [note, setNote] = useState(null)
  const [done, setDone] = useState('')
  const [profile, setProfile] = useState(false)
  const heading = useRef(null)
  const shown = useRef(false)
  const ids = { title: `signpush-${surface}-title`, time: `signpush-${surface}-time`, range: `signpush-${surface}-range`, text: `signpush-${surface}-text` }

  useEffect(() => {
    let live = true
    setProfile(hasTodayProfile())
    pushStatus().then((st) => {
      if (!live) return
      const rec = readSignPush()
      if (st === 'on') setState(rec?.slug === slug ? 'on' : 'other')
      else {
        if (rec) writeSignPush(null) // the subscription is gone: the record heals itself
        setState(st === 'off' ? 'ask' : st)
      }
    }).catch(() => { if (live) setState('unsupported') })
    return () => { live = false }
  }, [slug])

  useEffect(() => {
    if (shown.current || state === 'checking') return
    shown.current = true
    if (state === 'ask') track('sign_push', `shown-${surface}`)
    else if (state === 'ios') track('sign_push', 'shown-ios')
    else if (state === 'denied' || state === 'unsupported') track('sign_push', state)
  }, [state]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { if (state === 'done') heading.current?.focus() }, [state])

  const run = async (fn) => {
    setBusy(true); setError(false); setNote(null)
    try { await fn() } catch { setError(true) } finally { setBusy(false) }
  }
  const remember = () => {
    if (getMySign() === slug) return ''
    setMySign(slug)
    track('my_sign', 'set')
    return ` ${kit('savedSign')}: ${name}.`
  }
  const finishWith = (text, extra = '') => { setDone(text); setState('done'); announce?.(text + extra) }

  // Saves the whole reminder set with this sign (POST /api/push/subscribe replaces the set).
  const save = async (sub, t, fresh = false) => {
    const { list, quiet, store, prev } = await reminderSet(t, fresh)
    const res = await postJson('/api/push/subscribe', { ...subscribeBody(sub, { list, quiet, locale }), sign: slug })
    if (!res.ok) throw new Error(`subscribe ${res.status}`)
    if (store) { store.actions.setReminders(list); store.actions.setNotify({ quiet }) }
    return prev
  }

  const turnOn = () => run(async () => {
    if (!morningTime(time)) return
    track('sign_push', `yes-${surface}`)
    const { permission, sub } = await requestSubscription()
    track('push_perm', permission === 'default' ? 'dismissed' : permission)
    if (permission === 'denied') { track('sign_push', 'denied'); setState('denied'); return }
    if (!sub) { setNote(k('dismissed')); return } // dismissed: the ask stays, no retry loop
    const prev = await save(sub, time, true)
    claimSeen() // turning reminders on is not "opened the app today"
    writeSignPush({ slug, time, by: 'sign', prev })
    const extra = remember()
    updateAsk(finish) // Today's own soft ask is not offered again
    track('push_on')
    track('sign_push', `on-${surface}`)
    finishWith(k('done', { sign: name, time: clockLabel(locale, time) }), extra)
  })

  const use = () => run(async () => {
    const sub = await currentSubscription()
    const rec = readSignPush()
    if (!sub) { writeSignPush(null); setState('ask'); return }
    const res = await postJson('/api/push/sign', { endpoint: sub.endpoint, sign: slug })
    let t = rec?.time || null
    let by = rec?.by || 'today'
    if (res.status === 404) {
      // The server no longer knows this device: subscribe again (permission is already granted, so no prompt).
      t = morningTime(time) ? time : '07:30'
      await save(sub, t)
      by = hasTodayProfile() ? 'today' : 'sign'
    } else if (!res.ok) throw new Error(`sign ${res.status}`)
    t = t || (await todayMorningTime())
    writeSignPush({ slug, time: t, by })
    const extra = remember()
    track('sign_push', `use-${surface}`)
    finishWith(t ? k('done', { sign: name, time: clockLabel(locale, t) }) : k('doneNoTime', { sign: name }), extra)
  })

  const saveTime = () => run(async () => {
    if (!morningTime(time)) return
    const sub = await currentSubscription()
    if (!sub) { writeSignPush(null); setState('ask'); return }
    await save(sub, time)
    writeSignPush({ ...(readSignPush() || { by: 'sign' }), slug, time })
    const text = k('saved', { time: clockLabel(locale, time) })
    setNote(text); announce?.(text)
  })

  const turnOff = () => run(async () => {
    const result = await stopSignPush()
    if (result === 'deleted') track('push_off')
    track('sign_push', `off-${surface}`)
    announce?.(result === 'deleted' ? k('offDone', { sign: name }) : k('removed', { sign: name }))
    onClose()
  })

  const later = () => {
    track('sign_push', state === 'ios' ? 'later-ios' : `later-${surface}`)
    onClose()
  }
  const onKeyDown = (e) => { if (e.key === 'Escape') { e.stopPropagation(); onClose() } }

  const valid = morningTime(time)
  const wa = Boolean(whatsappChannel(locale)) // the WhatsApp line only when the channel link exists
  const timeRow = (
    <>
      <div className="push-ask-row">
        <label htmlFor={ids.time} className="small muted">{a('timeLabel')}</label>
        <input id={ids.time} type="time" className="form-control reminder-time" value={time} min={MORNING_MIN} max={MORNING_MAX}
          aria-describedby={ids.range} aria-invalid={!valid} onChange={(e) => setTime(e.target.value || time)} required />
      </div>
      <p id={ids.range} className={`kit-signpush-range mt-1 mb-0${valid ? ' muted' : ' is-invalid'}`}>
        {a('timeRange', { from: clockLabel(locale, MORNING_MIN), to: clockLabel(locale, MORNING_MAX) })}
      </p>
    </>
  )
  const closeBtn = (label = k('close')) => <button type="button" className="btn btn-cosmic push-ask-btn" onClick={later} disabled={busy}>{label}</button>
  const icon = (cls) => <i className={`fas ${cls} kit-signpush-icon`} aria-hidden="true" />

  let title = k('panelLabel', { sign: name })
  let hideTitle = true
  let body = null
  if (state === 'checking') {
    body = <p className="small mb-0" role="status"><i className="fas fa-circle-notch fa-spin me-2" aria-hidden="true" />{k('checking')}</p>
  } else if (state === 'ask') {
    const m = rem.raw('sign')
    const pv = preview ? signLine({ m, name, color: colorInLine(locale, preview.color), number: preview.number, dos: preview.dos || [] }) : null
    title = k('title', { sign: name }); hideTitle = false
    body = (
      <>
        <p id={ids.text} className="small muted mb-3">{k('text')}</p>
        {pv && (
          <figure className={`push-preview ${preview.dos?.length ? 'mb-3' : 'mb-1'}`} aria-label={a('previewLabel')}>
            <img src="/icons/icon-192.png" alt="" width="36" height="36" className="push-preview-icon" />
            <figcaption className="push-preview-text">
              <span className="push-preview-head"><span>ZodiacSign</span><span>{a('now')}</span></span>
              <strong className="d-block">{pv.title}</strong>
              <span className="d-block">{pv.body}</span>
            </figcaption>
          </figure>
        )}
        {pv && !preview.dos?.length && <p className="kit-signpush-fine muted mb-3">{k('previewNote')}</p>}
        {timeRow}
        <div className="push-ask-actions mt-3">
          <button type="button" className="btn btn-gold push-ask-btn" style={{ color: '#0d0221' }} onClick={turnOn} disabled={busy || !valid}>
            <i className="fas fa-bell me-2" aria-hidden="true" />{busy ? app('pushWorking') : a('yes')}
          </button>
          {closeBtn(a('later'))}
        </div>
        {note && <p className="small mt-2 mb-0" role="status">{note}</p>}
        <p className="kit-signpush-fine muted mt-2 mb-0">
          {getMySign() !== slug && <>{k('saves', { sign: name })} </>}{k('fine')}{' '}
          <Link href="/privacy" prefetch={false} className="kit-link">{k('privacy')}</Link>
        </p>
      </>
    )
  } else if (state === 'ios') {
    title = a('iosTitle'); hideTitle = false
    body = (
      <>
        <p className="small mb-3">{a('iosText')}</p>
        <ol className="push-ask-steps small mb-3">
          <li><i className="fas fa-arrow-up-from-bracket me-2" aria-hidden="true" />{a('iosStep1')}</li>
          <li><i className="fas fa-square-plus me-2" aria-hidden="true" />{a('iosStep2')}</li>
          <li><i className="fas fa-bell me-2" aria-hidden="true" />{a('iosStep3')}</li>
        </ol>
        {closeBtn(a('gotIt'))}
      </>
    )
  } else if (state === 'denied' || state === 'unsupported') {
    body = (
      <>
        <p className="small mb-3 d-flex gap-2">{icon('fa-circle-info')}<span>{state === 'denied' ? app('pushDenied') : wa ? k('unsupported') : k('unsupportedBookmark', { sign: name })}</span></p>
        <div className="push-ask-actions">
          {closeBtn()}
          {state === 'unsupported' && wa && <WhatsAppFollow compact />}
        </div>
      </>
    )
  } else if (state === 'on') {
    const rec = readSignPush()
    title = k('onText', { sign: name, time: clockLabel(locale, rec?.time || time) }); hideTitle = false
    body = (
      <>
        {timeRow}
        <div className="push-ask-actions mt-3">
          <button type="button" className="btn btn-cosmic push-ask-btn" onClick={saveTime} disabled={busy || !valid || time === rec?.time}>{busy ? app('pushWorking') : k('save')}</button>
          <button type="button" className="btn btn-outline-cosmic push-ask-btn" onClick={turnOff} disabled={busy}>{k('off')}</button>
          {closeBtn()}
        </div>
        {note && <p className="small mt-2 mb-0" role="status">{note}</p>}
        <p className="small mt-2 mb-0"><Link href="/today#reminders" prefetch={false} className="kit-link">{k('more')}<span aria-hidden="true"> →</span></Link></p>
      </>
    )
  } else if (state === 'other') {
    title = k('alreadyOn', { sign: name }); hideTitle = false
    body = (
      <>
        {profile && <p className="small muted mb-3">{k('profileFirst')}</p>}
        <div className="push-ask-actions">
          <button type="button" className="btn btn-gold push-ask-btn" style={{ color: '#0d0221' }} onClick={use} disabled={busy}>
            <i className="fas fa-bell me-2" aria-hidden="true" />{busy ? app('pushWorking') : k('use', { sign: name })}
          </button>
          {closeBtn(a('later'))}
        </div>
      </>
    )
  } else if (state === 'done') {
    title = done; hideTitle = false
    body = (
      <div className="push-ask-actions">
        {closeBtn()}
        <button type="button" className="btn btn-outline-cosmic push-ask-btn" onClick={turnOff} disabled={busy}>{k('off')}</button>
      </div>
    )
  }

  return (
    <section className={`glass push-ask kit-signpush is-${state}`} aria-labelledby={ids.title} aria-describedby={state === 'ask' ? ids.text : undefined} onKeyDown={onKeyDown}>
      <h3 id={ids.title} ref={heading} tabIndex={-1} className={hideTitle ? 'visually-hidden' : 'kit-signpush-title'}>
        {state === 'on' || state === 'done' ? icon('fa-circle-check is-ok') : null}
        <span>{title}</span>
      </h3>
      {body}
      {error && <p className="small mt-2 mb-0 kit-signpush-error" role="alert">{app('pushError')}</p>}
    </section>
  )
}
