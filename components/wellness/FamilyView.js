'use client'
import { useEffect, useRef, useState } from 'react'
import { useTranslations, useLocale } from 'next-intl'
import { Link, useRouter } from '@/i18n/navigation'
import { useWellness, actions, MAX_MEMBERS } from '@/lib/wellness/store'
import { ageOn, ownerId } from '@/lib/wellness/engine'
import Icon3D from '@/components/Icon3D'
import SignGlyph from '@/components/SignGlyph'
import MemberSheet from './MemberSheet'
import FamilyShare from './FamilyShare'
import { Avatar, memberSign, Disclaimer, SaveNotice } from './shared'
import ConfirmSheet from '@/components/ConfirmSheet'
import Skeleton from '@/components/Skeleton'
import { useAnnounce } from '@/components/LiveRegion'
import { stateName, countryName } from '@/lib/wellness/regional'
import { analyticsAllowed, setAnalytics, track } from '@/lib/analytics'
import { absoluteUrl } from '@/lib/seo'
import { useProfiles } from '@/components/cosmic/useCosmic'
import { Stars, Swatch, ShareGuidance, dayAdvice, guidanceText, useFmt } from '@/components/cosmic/Guidance'
import { intlLocale } from '@/i18n/routing'

const REL_KEY = { self: 'relSelf', partner: 'relPartner', child: 'relChild', parent: 'relParent', grandparent: 'relGrandparent', sibling: 'relSibling', other: 'relOther' }
const ELEMENTS = ['fire', 'earth', 'air', 'water']
const NO_PROFILES = { members: [] }

// traits: { [slug]: { positive, negative } } in this language, from the page (the full
// sign texts stay on the server).
export default function FamilyView({ traits = {} }) {
  const state = useWellness()
  const t = useTranslations('app')
  const [sheet, setSheet] = useState({ open: false, member: null })
  const [msg, setMsg] = useState(null)
  const [resetOpen, setResetOpen] = useState(false)
  const fileRef = useRef(null)
  const announce = useAnnounce()
  const profiles = useProfiles(state?.members || [])
  const owner = state ? ownerId(state) : null
  const pending = !state
  const view = state || NO_PROFILES
  const pre = pending ? ' pre-new' : ''

  const exportData = () => {
    const url = URL.createObjectURL(new Blob([actions.exportJson()], { type: 'application/json' }))
    const a = Object.assign(document.createElement('a'), { href: url, download: `zodiacsign-backup-${new Date().toISOString().slice(0, 10)}.json` })
    document.body.appendChild(a); a.click(); a.remove()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
  const importData = async (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    let next
    try {
      actions.importJson(await file.text())
      // In a family, the restored profiles reach everyone's phones at the next sync: say so.
      next = { ok: true, text: state?.family ? `${t('importDone')} ${t('importShared')}` : t('importDone') }
    } catch { next = { ok: false, text: t('importError') } }
    setMsg(next)
    announce(next.text)
    e.target.value = ''
  }

  return (
    <div className="app-shell">
      <div className="container" style={{ maxWidth: 1100 }}>
        <header className="d-flex align-items-center justify-content-between gap-3 mb-4">
          <div className="d-flex align-items-center gap-3 min-w-0">
            <Icon3D name="family" size={60} />
            <div>
              <h1 className="app-title">{t('familyTitle')}</h1>
              <p className="app-subtitle">{t('familySubtitle')}</p>
            </div>
          </div>
          {state && state.members.length > 0 && state.members.length < MAX_MEMBERS && (
            <button type="button" className="btn btn-cosmic icon-btn icon-btn-round" aria-label={t('addMember')} title={t('addMember')} onClick={() => setSheet({ open: true, member: null })}>
              <i className="fas fa-plus" aria-hidden="true" />
            </button>
          )}
        </header>

        {/* Before the profiles are read (server render and first paint): the empty screen for
            a new visitor, the skeleton for someone with saved profiles. ProfilesScript marks
            <html> before paint, so each sees only theirs and the text paints with the page. */}
        {pending && <div className="pre-returning"><Skeleton variant="family" /></div>}
        <SaveNotice />
        {!view.members.length && (
          <section id="family-empty" className={`glass empty-hero mb-4${pre}`}>
            <div className="icon-cluster" aria-hidden="true">{['family', 'moon', 'star'].map((n) => <Icon3D key={n} name={n} size={56} />)}</div>
            <h2 className="app-section-title">{t('emptyTitle')}</h2>
            <p className="muted mx-auto" style={{ maxWidth: 520 }}>{t('emptyText')}</p>
            <button type="button" className="btn btn-gold px-4" onClick={() => setSheet({ open: true, member: null })}>{t('addFirst')}</button>
          </section>
        )}

        {view.members.length > 0 && <FamilyShare state={view} />}

        <FamilyHarmony members={view.members} profiles={profiles} />

        <ul className="list-unstyled d-grid gap-3 mb-0">
          {view.members.map((m) => (
            <MemberCard key={m.id} member={m} traits={traits} data={profiles?.[m.id]} loading={!profiles && Boolean(m.dob)}
              owner={m.id !== owner ? view.members.find((x) => x.id === owner) : null} ownerData={profiles?.[owner]}
              onEdit={() => setSheet({ open: true, member: m })} />
          ))}
        </ul>
        {view.members.length >= MAX_MEMBERS && <p className="muted small mt-2">{t('maxMembers', { max: MAX_MEMBERS })}</p>}

        <section className={`glass p-3 p-md-4 mt-4${pre}`} aria-labelledby="data-title">
          <div className="d-flex align-items-center gap-3 mb-3">
            <Icon3D name="calendar" size={44} />
            <div>
              <h2 id="data-title" className="app-section-title m-0">{t('dataTitle')}</h2>
              <span className="muted small">{t('privacyNote')}</span>
            </div>
          </div>
          <div className="d-flex flex-wrap gap-2">
            <button type="button" className="btn btn-outline-cosmic btn-sm" onClick={exportData} disabled={!view.members.length}><i className="fas fa-download me-2" aria-hidden="true" />{t('exportData')}</button>
            <button type="button" className="btn btn-outline-cosmic btn-sm" onClick={() => fileRef.current?.click()}><i className="fas fa-upload me-2" aria-hidden="true" />{t('importData')}</button>
            <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={importData} aria-label={t('importData')} />
            <button type="button" className="btn btn-sm btn-danger-soft" disabled={!view.members.length} onClick={() => setResetOpen(true)}>
              <i className="fas fa-trash me-2" aria-hidden="true" />{t('resetData')}
            </button>
          </div>
          {/* Visual only: announce() speaks the same text through the shared live region. */}
          {msg && <p className="small mt-2 mb-0" style={{ color: msg.ok ? '#86efac' : '#fca5a5' }}>{msg.text}</p>}
          <AnalyticsSwitch t={t} />
        </section>
        <Disclaimer className={pre} />
      </div>
      <MemberSheet open={sheet.open} member={sheet.member} isFirst={!state?.members.length} onClose={() => setSheet({ open: false, member: null })} />
      <ConfirmSheet open={resetOpen} title={t('resetConfirm')} message={t('resetText')} confirmLabel={t('deleteAllAction')}
        onConfirm={() => actions.resetAll()} onClose={() => setResetOpen(false)} />
    </div>
  )
}

function MemberCard({ member, traits, data, loading, owner, ownerData, onEdit }) {
  const t = useTranslations('app')
  const c = useTranslations('cosmic')
  const a = useTranslations('astro')
  const locale = useLocale()
  const router = useRouter()
  const f = useFmt(data?.where?.tz || 'Asia/Kolkata')
  const sign = memberSign(member, locale)
  const age = ageOn(member.dob)
  const place = [stateName(member.country, member.state, locale), countryName(member.country, locale)].filter(Boolean).join(', ')
  const p = data?.profile
  const day = data?.day
  const advice = day ? dayAdvice(c, day, member, f) : null
  const moonEl = p ? ELEMENTS[p.moonSign % 4] : null
  const pair = p && ownerData?.profile ? data.C.harmony(data.C.SIGNS[ownerData.profile.moonSign], data.C.SIGNS[p.moonSign]) : null
  const dateF = (d) => new Intl.DateTimeFormat(intlLocale(locale), { month: 'short', year: 'numeric' }).format(new Date(d))
  const open = (href) => { actions.setActive(member.id); router.push(href) }

  return (
    <li>
      <article className="glass p-3 p-md-4" aria-labelledby={`member-name-${member.id}`}>
        <header className="d-flex flex-wrap align-items-center gap-3">
          <Avatar member={member} size="lg" />
          <div className="flex-grow-1">
            <h2 id={`member-name-${member.id}`} className="app-section-title m-0">{member.name}</h2>
            <span className="muted small">
              {t(REL_KEY[member.relation] || 'relOther')}{age != null && ` · ${t('age', { age })}`}{sign && ` · ${sign.name}`}{place && ` · 📍 ${place}`}
            </span>
          </div>
          <button type="button" className="btn btn-sm btn-outline-cosmic" aria-label={t('editMemberNamed', { name: member.name })} onClick={onEdit}>
            <i className="fas fa-pen me-1" aria-hidden="true" />{t('editMember')}
          </button>
        </header>

        {!member.dob && <p className="small muted mt-3 mb-0">{c('needDob')}</p>}
        {/* Holds the space the profile will take, so the page does not jump when it arrives. */}
        {loading && <div className="member-profile-skeleton mt-3"><Skeleton variant="card" label={c('loading')} /></div>}

        {p && (
          <div className="row g-3 mt-1">
            <section className="col-lg-7" aria-labelledby={`member-name-${member.id} prof-${member.id}`}>
              <h3 id={`prof-${member.id}`} className="guide-h">{c('profileTitle')}</h3>
              <dl className="profile-facts">
                <div><dt>{c('sunSignL')}</dt><dd className="d-flex align-items-center gap-2">{sign && <SignGlyph sign={sign} size={28} />}{sign?.name}</dd></div>
                <div><dt>{c('moonSignL')}</dt><dd>{a(`rashi.${p.moonSign}`)}{p.moonSure ? '' : ' *'}</dd></div>
                <div><dt>{c('nakshatraL')}</dt><dd>{a('padaValue', { nak: a(`names.nakshatra.${p.nakshatra}`), pada: p.pada })}</dd></div>
                <div><dt>{c('lagnaL')}</dt><dd>{p.lagna != null ? a(`rashi.${p.lagna}`) : <span className="muted small">{c('lagnaUnknown')}</span>}</dd></div>
                <div><dt>{c('lifePathL')}</dt><dd><strong className="luck-num">{p.lifePath}</strong> <span className="small muted">{c(`numTheme.${p.lifePath}`)}</span></dd></div>
                {p.dasha && <div><dt>{c('dashaL')}</dt><dd>{c('dashaValue', { maha: a(`planets.${p.dasha.maha}`), sub: a(`planets.${p.dasha.sub || p.dasha.maha}`), until: dateF(p.dasha.subEnd || p.dasha.mahaEnd) })}</dd></div>}
                <div><dt>{c('elementL')}</dt><dd>{c(`elements.${moonEl}`)}</dd></div>
                <div><dt>{c('stoneL')}</dt><dd>{c(`stones.${p.remedy.stone}`)} · {c(`metals.${p.remedy.metal}`)}</dd></div>
                <div className="wide" style={{ gridColumn: '1 / -1' }}><dt>{c('colorsL')}</dt><dd>{p.remedy.colors.map((k) => <Swatch key={k} color={k} label={c(`colors.${k}`)} />)}</dd></div>
                <div className="wide" style={{ gridColumn: '1 / -1' }}><dt>{c('mantraL')}</dt><dd><span className="mantra">{c(`mantra.${p.remedy.planet}`)}</span></dd></div>
              </dl>
              {!p.moonSure && <p className="small muted mt-2 mb-0">* {c('moonUnsure')}</p>}
              {sign && traits[sign.slug] && (
                <div className="row g-2 mt-2">
                  <div className="col-sm-6">
                    <h4 className="small muted mb-1">{c('strengths')}</h4>
                    <ul className="trait-chips">{traits[sign.slug].positive.slice(0, 5).map((x) => <li key={x}>{x}</li>)}</ul>
                  </div>
                  <div className="col-sm-6">
                    <h4 className="small muted mb-1">{c('watchFor')}</h4>
                    <ul className="trait-chips watch">{traits[sign.slug].negative.slice(0, 4).map((x) => <li key={x}>{x}</li>)}</ul>
                  </div>
                </div>
              )}
            </section>

            <section className="col-lg-5 d-grid gap-2 align-content-start" aria-labelledby={`today-${member.id}`}>
              <h3 id={`today-${member.id}`} className="guide-h">{c('todayFor', { name: member.name })}</h3>
              <div className="d-flex flex-wrap align-items-center gap-2">
                <Stars score={day.score} label={c('scoreLabel', { score: day.score })} />
                <strong className="small">{c(`score.${day.score}`)}</strong>
              </div>
              {day.chandrashtama && <p className="guide-alert small mb-0">{c('chandrashtama')}</p>}
              <p className="small mb-0"><i className="fas fa-circle-check me-1 text-success" aria-hidden="true" />{advice.mainDo}</p>
              <p className="small mb-0">{c('luckyColor')}: {day.colors.map((k) => <Swatch key={k} color={k} label={c(`colors.${k}`)} />)}</p>
              <div className="tip">
                <Icon3D name="heart" size={34} />
                <div>
                  <strong className="d-block small" style={{ color: 'var(--color-gold)' }}>{c('understandTitle', { name: member.name })}</strong>
                  <span className="small">{c(`understand.${moonEl}`)}</span>
                </div>
              </div>
              {pair && owner && (
                <div className="tip">
                  <Icon3D name="family" size={34} />
                  <div>
                    <strong className="d-block small" style={{ color: 'var(--color-gold)' }}>{c('getAlongTitle', { a: owner.name, b: member.name })} · {c(`harmonyLevel.${pair.score}`)}</strong>
                    <span className="small">{c(`getAlong.${pair.pair}`)} {c(`aspect.${pair.aspect}`)}</span>
                  </div>
                </div>
              )}
              <ShareGuidance label={c('shareFor', { name: member.name })} subject={member.name}
                text={guidanceText({ c, a, f, member, guide: day, advice, profile: p, url: absoluteUrl(locale, '/today') })}
                onShare={() => track('guide_share')} />
            </section>
          </div>
        )}

        <div className="d-flex flex-wrap gap-2 mt-3">
          <button type="button" className="btn btn-sm btn-outline-cosmic" aria-label={t('checklistNamed', { name: member.name })} onClick={() => open('/today')}>
            <i className="fas fa-circle-check me-2" aria-hidden="true" />{t('skipToChecklist')}
          </button>
          {member.dob && (
            <button type="button" className="btn btn-sm btn-outline-cosmic" aria-label={t('chartNamed', { name: member.name })} onClick={() => open('/kundli')}>
              <i className="fas fa-dharmachakra me-2" aria-hidden="true" />{c('openKundli')}
            </button>
          )}
        </div>
      </article>
    </li>
  )
}

/** Who flows easily with whom: element harmony of each pair's Moon signs. */
function FamilyHarmony({ members, profiles }) {
  const c = useTranslations('cosmic')
  if (!profiles) {
    // Same footprint as the card that replaces it (only shown when it will appear).
    return members.filter((m) => m.dob).length >= 2
      ? <div className="glass p-3 p-md-4 mb-3 harmony-skeleton"><Skeleton variant="card" label={c('loading')} /></div>
      : null
  }
  const list = members.filter((m) => profiles[m.id])
  if (list.length < 2) return null
  const C = profiles[list[0].id].C
  const h = (x, y) => C.harmony(C.SIGNS[profiles[x.id].profile.moonSign], C.SIGNS[profiles[y.id].profile.moonSign])
  const pairs = []
  list.forEach((x, i) => list.slice(i + 1).forEach((y) => pairs.push({ x, y, ...h(x, y) })))
  pairs.sort((p, q) => q.score - p.score)
  const best = pairs[0]
  const hard = pairs.length > 1 && pairs.at(-1).score < best.score ? pairs.at(-1) : null
  return (
    <section className="glass p-3 p-md-4 mb-3" aria-labelledby="harmony-title">
      <div className="d-flex align-items-center gap-3 mb-2">
        <Icon3D name="heart" size={44} />
        <div>
          <h2 id="harmony-title" className="app-section-title m-0">{c('harmonyTitle')}</h2>
          <span className="muted small">{c('harmonySub')}</span>
        </div>
      </div>
      <div className="table-responsive">
        <table className="harmony-table">
          <thead><tr><td />{list.map((m) => <th key={m.id} scope="col">{m.name}</th>)}</tr></thead>
          <tbody>
            {list.map((x) => (
              <tr key={x.id}>
                <th scope="row">{x.name}</th>
                {list.map((y) => {
                  if (x.id === y.id) return <td key={y.id} className="self">—</td>
                  const r = h(x, y)
                  return <td key={y.id} className={`h-${r.score}`} title={c(`harmonyLevel.${r.score}`)}><span aria-hidden="true">{'♥'.repeat(r.score)}</span><span className="visually-hidden"> {c(`harmonyLevel.${r.score}`)}</span></td>
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ul className="pair-list mt-3">
        <li><strong>{c('bestPair', { a: best.x.name, b: best.y.name })}</strong><span className="d-block small">{c(`getAlong.${best.pair}`)}</span></li>
        {hard && <li><strong>{c('frictionPair', { a: hard.x.name, b: hard.y.name })}</strong><span className="d-block small">{c(`getAlong.${hard.pair}`)} {c(`aspect.${hard.aspect}`)}</span></li>}
      </ul>
      <p className="muted mt-2 mb-0" style={{ fontSize: '0.75rem' }}>{c('harmonyNote')}</p>
    </section>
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
    <div className="mt-3 mb-0">
      {/* One 44pt label row, like the reminder switches on Today. */}
      <label className="form-check form-switch reminder-switch m-0" htmlFor="analytics-on">
        <input className="form-check-input" type="checkbox" role="switch" id="analytics-on" checked={on} disabled={blocked}
          aria-describedby="analytics-help"
          onChange={(e) => { setAnalytics(e.target.checked); setOn(e.target.checked) }} />
        <span className="small">{t('analyticsLabel')}</span>
      </label>
      <span id="analytics-help" className="d-block muted" style={{ fontSize: '0.75rem' }}>{blocked ? t('analyticsBlocked') : t('analyticsHelp')}</span>
    </div>
  )
}
