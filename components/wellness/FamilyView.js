'use client'
import { useEffect, useRef, useState } from 'react'
import { useTranslations, useLocale } from 'next-intl'
import { Link, useRouter } from '@/i18n/navigation'
import { useWellness, actions, MAX_MEMBERS } from '@/lib/wellness/store'
import { ageOn, ageGroup, bmi, tipsFor, SLEEP_RANGE } from '@/lib/wellness/engine'
import Icon3D from '@/components/Icon3D'
import MemberSheet from './MemberSheet'
import FamilyShare from './FamilyShare'
import { Avatar, memberSign, Disclaimer } from './shared'
import { seasonFor, stateName, countryName } from '@/lib/wellness/regional'
import { analyticsAllowed, setAnalytics } from '@/lib/analytics'

const REL_KEY = { self: 'relSelf', partner: 'relPartner', child: 'relChild', parent: 'relParent', grandparent: 'relGrandparent', sibling: 'relSibling', other: 'relOther' }
const TIP_ICON = { start: 'spark', sleep: 'sleep', water: 'water', steps: 'steps', active: 'run', veggies: 'apple', mindful: 'lotus', bmiLow: 'heart', bmiHigh: 'heart', great: 'trophy' }
const BMI_KEY = { under: 'bmiUnder', healthy: 'bmiHealthy', over: 'bmiOver', obese: 'bmiObese' }

export default function FamilyView() {
  const state = useWellness()
  const t = useTranslations('app')
  const [sheet, setSheet] = useState({ open: false, member: null })
  const [msg, setMsg] = useState(null)
  const fileRef = useRef(null)

  const exportData = () => {
    const url = URL.createObjectURL(new Blob([actions.exportJson()], { type: 'application/json' }))
    const a = Object.assign(document.createElement('a'), { href: url, download: `zodiacsign-backup-${new Date().toISOString().slice(0, 10)}.json` })
    document.body.appendChild(a); a.click(); a.remove()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
  const importData = async (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    try { actions.importJson(await file.text()); setMsg({ ok: true, text: t('importDone') }) } catch { setMsg({ ok: false, text: t('importError') }) }
    e.target.value = ''
  }

  return (
    <div className="app-shell">
      <div className="container" style={{ maxWidth: 1100 }}>
        <header className="d-flex flex-wrap align-items-end justify-content-between gap-3 mb-4">
          <div className="d-flex align-items-center gap-3">
            <Icon3D name="family" size={60} />
            <div>
              <h1 className="app-title">{t('familyTitle')}</h1>
              <p className="app-subtitle">{t('familySubtitle')}</p>
            </div>
          </div>
          {state && state.members.length < MAX_MEMBERS && (
            <button type="button" className="btn btn-gold px-4" style={{ color: '#1a0533' }} onClick={() => setSheet({ open: true, member: null })}>
              <i className="fas fa-user-plus me-2" aria-hidden="true" />{t('addMember')}
            </button>
          )}
        </header>

        {!state ? <p className="muted" role="status">{t('loading')}</p> : (
          <>
            {!state.members.length && (
              <section className="glass empty-hero mb-4">
                <div className="icon-cluster" aria-hidden="true">{['family', 'heart', 'star'].map((n) => <Icon3D key={n} name={n} size={56} />)}</div>
                <h2 className="app-section-title">{t('emptyTitle')}</h2>
                <p className="muted mx-auto" style={{ maxWidth: 520 }}>{t('emptyText')}</p>
                <button type="button" className="btn btn-gold px-4" style={{ color: '#1a0533' }} onClick={() => setSheet({ open: true, member: null })}>{t('addFirst')}</button>
              </section>
            )}

            {state.members.length > 0 && <FamilyShare state={state} />}

            <ul className="list-unstyled d-grid gap-3 mb-0">
              {state.members.map((m) => (
                <MemberCard key={m.id} member={m} state={state} onEdit={() => setSheet({ open: true, member: m })} />
              ))}
            </ul>
            {state.members.length >= MAX_MEMBERS && <p className="muted small mt-2">{t('maxMembers', { max: MAX_MEMBERS })}</p>}

            <section className="glass p-3 p-md-4 mt-4" aria-labelledby="data-title">
              <div className="d-flex align-items-center gap-3 mb-3">
                <Icon3D name="calendar" size={44} />
                <div>
                  <h2 id="data-title" className="app-section-title m-0">{t('dataTitle')}</h2>
                  <span className="muted small">{t('privacyNote')}</span>
                </div>
              </div>
              <div className="d-flex flex-wrap gap-2">
                <button type="button" className="btn btn-outline-cosmic btn-sm" onClick={exportData} disabled={!state.members.length}><i className="fas fa-download me-2" aria-hidden="true" />{t('exportData')}</button>
                <button type="button" className="btn btn-outline-cosmic btn-sm" onClick={() => fileRef.current?.click()}><i className="fas fa-upload me-2" aria-hidden="true" />{t('importData')}</button>
                <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={importData} aria-label={t('importData')} />
                <button type="button" className="btn btn-sm btn-outline-danger" disabled={!state.members.length} onClick={() => { if (window.confirm(t('resetConfirm'))) actions.resetAll() }}>
                  <i className="fas fa-trash me-2" aria-hidden="true" />{t('resetData')}
                </button>
              </div>
              {msg && <p role="status" className="small mt-2 mb-0" style={{ color: msg.ok ? '#86efac' : '#fca5a5' }}>{msg.text}</p>}
              <AnalyticsSwitch t={t} />
            </section>
            <Disclaimer />
          </>
        )}
      </div>
      <MemberSheet open={sheet.open} member={sheet.member} isFirst={!state?.members.length} onClose={() => setSheet({ open: false, member: null })} />
    </div>
  )
}

function MemberCard({ member, state, onEdit }) {
  const t = useTranslations('app')
  const tipsT = useTranslations('tips')
  const reg = useTranslations('regional')
  const plansT = useTranslations('plans')
  const locale = useLocale()
  const router = useRouter()
  const sign = memberSign(member, locale)
  const age = ageOn(member.dob)
  const group = ageGroup(age)
  const b = bmi(member)
  const sleep = SLEEP_RANGE[group]
  const tips = tipsFor(member, state).slice(0, 3)
  const season = seasonFor(member)
  const place = [stateName(member.country, member.state, locale), countryName(member.country, locale)].filter(Boolean).join(', ')
  const activePlan = state.plans[member.id]?.id

  return (
    <li>
      <article className="glass p-3 p-md-4" aria-labelledby={`m-${member.id}`}>
        <header className="d-flex flex-wrap align-items-center gap-3">
          <Avatar member={member} size="lg" />
          <div className="flex-grow-1">
            <h2 id={`m-${member.id}`} className="app-section-title m-0">{member.name}</h2>
            <span className="muted small">
              {t(REL_KEY[member.relation] || 'relOther')} · {age != null && t('age', { age })}{sign && ` · ${sign.name}`}{place && ` · 📍 ${place}`}
            </span>
          </div>
          <div className="d-flex gap-2">
            <button type="button" className="btn btn-sm btn-outline-cosmic" onClick={onEdit}><i className="fas fa-pen me-1" aria-hidden="true" />{t('editMember')}</button>
            <button type="button" className="btn btn-sm btn-outline-danger" aria-label={`${t('remove')} ${member.name}`} onClick={() => { if (window.confirm(t('removeConfirm', { name: member.name }))) actions.removeMember(member.id) }}>
              <i className="fas fa-trash" aria-hidden="true" />
            </button>
          </div>
        </header>

        <div className="row g-3 mt-1">
          <section className="col-md-4" aria-label={t('snapshot')}>
            <h3 className="small text-uppercase muted mb-2" style={{ letterSpacing: '0.08em' }}>{t('snapshot')}</h3>
            <div className="d-grid gap-2">
              <div className="stat-pill">
                <Icon3D name="heart" size={34} />
                <span>
                  {b ? (
                    <><strong>{t('bmi', { value: b.value })}</strong><small>{t(BMI_KEY[b.category])}</small></>
                  ) : (
                    <small>{age != null && age < 20 ? t('bmiChild') : t('bmiMissing')}</small>
                  )}
                </span>
              </div>
              {b?.asianRisk || (b && b.value >= 23) ? <p className="small muted m-0">{t('bmiAsian')}</p> : null}
              {sleep && (
                <div className="stat-pill">
                  <Icon3D name="sleep" size={34} />
                  <small>{t('sleepRange', { min: sleep[0], max: sleep[1] })}</small>
                </div>
              )}
            </div>
          </section>

          <section className="col-md-8" aria-labelledby={`tips-${member.id}`}>
            <h3 id={`tips-${member.id}`} className="small text-uppercase muted mb-2" style={{ letterSpacing: '0.08em' }}>{t('tipsTitle', { name: member.name })}</h3>
            <ul className="list-unstyled d-grid gap-2 mb-0">
              {season && (
                <li className="tip tip-season">
                  <Icon3D name={season === 'heat' ? 'sun' : season === 'monsoon' ? 'water' : 'freeze'} size={40} />
                  <div className="flex-grow-1">
                    <strong className="d-block">{reg(`season.${season}.title`)}</strong>
                    <span className="small muted">{reg(`season.${season}.body`)}</span>
                    <ol>{['s1', 's2', 's3'].map((s) => <li key={s}>{reg(`season.${season}.${s}`)}</li>)}</ol>
                  </div>
                </li>
              )}
              {tips.map((tip) => (
                <li key={tip.key} className="tip">
                  <Icon3D name={TIP_ICON[tip.key]} size={40} />
                  <div className="flex-grow-1">
                    <strong className="d-block">{tipsT(`${tip.key}.title`, tip.params || {})}</strong>
                    <span className="small muted">{tipsT(`${tip.key}.body`, tip.params || {})}</span>
                    <ol>{['s1', 's2', 's3'].map((s) => <li key={s}>{tipsT(`${tip.key}.${s}`)}</li>)}</ol>
                    {tip.plan && tip.plan !== activePlan && (
                      <button type="button" className="btn btn-sm btn-cosmic mt-2" onClick={() => { actions.startPlan(member.id, tip.plan); actions.setActive(member.id); router.push('/today') }}>
                        <i className="fas fa-flag-checkered me-2" aria-hidden="true" />{t('tryPlan')}: {plansT(`${tip.plan}.name`)}
                      </button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </section>
        </div>
        <div className="mt-3">
          <Link href="/today" className="btn btn-sm btn-outline-cosmic" onClick={() => actions.setActive(member.id)}>
            <i className="fas fa-circle-check me-2" aria-hidden="true" />{t('skipToChecklist')}
          </Link>
        </div>
      </article>
    </li>
  )
}

// Anonymous usage counts: on by default, off with Do Not Track / GPC or this switch.
function AnalyticsSwitch({ t }) {
  const [on, setOn] = useState(null)
  const [blocked, setBlocked] = useState(false)
  useEffect(() => {
    const gpc = navigator.doNotTrack === '1' || Boolean(navigator.globalPrivacyControl)
    setBlocked(gpc)
    setOn(analyticsAllowed())
  }, [])
  if (on === null) return null
  return (
    <div className="form-check form-switch mt-3 mb-0">
      <input className="form-check-input" type="checkbox" role="switch" id="analytics-on" checked={on} disabled={blocked}
        onChange={(e) => { setAnalytics(e.target.checked); setOn(e.target.checked) }} />
      <label className="form-check-label small" htmlFor="analytics-on">{t('analyticsLabel')}</label>
      <span className="d-block muted" style={{ fontSize: '0.75rem' }}>{blocked ? t('analyticsBlocked') : t('analyticsHelp')}</span>
    </div>
  )
}
