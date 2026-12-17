'use client'
import { useEffect, useMemo, useState } from 'react'
import { useTranslations, useLocale } from 'next-intl'
import { Link } from '@/i18n/navigation'
import { useWellness, actions } from '@/lib/wellness/store'
import { BADGES, dayKey, addDays, memberStats, familyStreakDays, rings, targetsFor, weekRecap, recapWeekStart, weekKey, AMBASSADOR_TIERS, ownerId } from '@/lib/wellness/engine'
import { myCode, withRef, refreshJoins } from '@/lib/wellness/referral'
import { track } from '@/lib/analytics'
import { absoluteUrl } from '@/lib/seo'
import { siteUrl } from '@/lib/site'
import Icon3D from '@/components/Icon3D'
import Skeleton from '@/components/Skeleton'
import { useAnnounce } from '@/components/LiveRegion'
import ShareBar from '@/components/ShareBar'
import ShareCardSheet from './ShareCard'
import { Avatar, MemberStrip, activeMember, memberSign, useFormat, Disclaimer } from './shared'
import { intlLocale } from '@/i18n/routing'

const RANK_ICON = { stardust: 'spark', comet: 'rocket', moon: 'moon', planet: 'medal', star: 'star', nebula: 'lotus', galaxy: 'crown' }

export default function AchievementsView() {
  const state = useWellness()
  const t = useTranslations('app')
  return (
    <div className="app-shell">
      <div className="container" style={{ maxWidth: 1100 }}>
        {!state ? <Skeleton variant="card" />
          : !state.members.length ? (
            <section className="glass empty-hero">
              <div className="icon-cluster" aria-hidden="true">{['trophy', 'crown', 'flame', 'medal'].map((n) => <Icon3D key={n} name={n} size={56} />)}</div>
              <h1 className="app-title mb-3">{t('awardsTitle')}</h1>
              <p className="muted mx-auto mb-4" style={{ maxWidth: 520 }}>{t('emptyText')}</p>
              <Link href="/today" className="btn btn-gold px-4" style={{ color: '#1a0533' }}>{t('addFirst')}</Link>
            </section>
          ) : <Awards state={state} />}
        <Disclaimer />
      </div>
    </div>
  )
}

function Awards({ state }) {
  const t = useTranslations('app')
  const ranksT = useTranslations('ranks')
  const badgesT = useTranslations('badges')
  const cardT = useTranslations('shareCard')
  const locale = useLocale()
  const [card, setCard] = useState(null)
  const fmt = useFormat()
  const today = dayKey()
  const member = activeMember(state)
  const fsd = useMemo(() => familyStreakDays(state, today), [state, today])
  const stats = useMemo(() => memberStats(member, state, today, fsd), [member, state, today, fsd])
  const board = useMemo(
    () => state.members.map((m) => ({ m, s: memberStats(m, state, today, fsd) })).sort((a, b) => b.s.xp - a.s.xp),
    [state, today, fsd]
  )
  const ids = Object.keys(BADGES)
  const earned = ids.filter((b) => stats.badges[b])
  const order = [...earned, ...ids.filter((b) => !stats.badges[b])]
  const progress = (stats.xp - stats.levelFloor) / (stats.levelCeil - stats.levelFloor)

  // Last 28 days, oldest first.
  const days = Array.from({ length: 28 }, (_, i) => addDays(today, i - 27))
  const level = (k) => {
    const d = stats.dayInfo[k]
    if (stats.frozenDays.includes(k)) return 'frozen'
    if (!d || !d.done) return ''
    if (d.perfect) return 'l3'
    return d.streakDay ? 'l2' : 'l1'
  }

  return (
    <>
      <header className="mb-3">
        <h1 className="app-title">{t('awardsTitle')}</h1>
        <p className="app-subtitle">{t('awardsSubtitle')}</p>
      </header>
      <ShareCardSheet open={Boolean(card)} data={card} onClose={() => setCard(null)} />
      <MemberStrip state={state} onSelect={(id) => actions.setActive(id)} />

      <div className="row g-3 mt-1">
        <section className="col-lg-7" aria-labelledby="lvl-title">
          <div className="glass p-3 p-md-4 h-100 d-flex flex-column flex-sm-row align-items-center gap-4">
            <div className="text-center">
              <Icon3D name={RANK_ICON[stats.rank]} size={110} tier={stats.level >= 10 ? 'gold' : stats.level >= 5 ? 'silver' : 'bronze'} className="celebration-icon" />
            </div>
            <div className="flex-grow-1 w-100">
              <h2 id="lvl-title" className="app-title" style={{ fontSize: '1.8rem' }}>{t('level', { level: stats.level })} · {ranksT(stats.rank)}</h2>
              <p className="muted mb-2">{t('xp', { xp: stats.xp })} · {t('toNext', { xp: stats.levelCeil - stats.xp, next: stats.level + 1 })}</p>
              <div className="xp-bar mb-3" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress * 100)} aria-label={t('level', { level: stats.level })}>
                <span style={{ width: `${progress * 100}%` }} />
              </div>
              <div className="row g-2">
                <div className="col-6"><div className="stat-pill"><Icon3D name="flame" size={34} /><span><strong>{t('days', { count: stats.streak })}</strong><small>{t('streak')}</small></span></div></div>
                <div className="col-6"><div className="stat-pill"><Icon3D name="trophy" size={34} /><span><strong>{t('days', { count: stats.longestStreak })}</strong><small>{t('longest')}</small></span></div></div>
              </div>
              <button type="button" className="btn btn-gold btn-sm px-3 mt-3" style={{ color: '#1a0533' }} onClick={() => {
                const logs = state.logs[member.id] || {}
                const day = logs[today] || {}
                setCard({
                  name: member.name, emoji: memberSign(member, locale)?.emoji, color: member.color,
                  headline: `${t('level', { level: stats.level })} · ${ranksT(stats.rank)}`,
                  sub: stats.streak > 0 ? `🔥 ${t('days', { count: stats.streak })}` : t('xp', { xp: stats.xp }),
                  rings: rings(day, day._t || targetsFor(member, state.plans[member.id], logs, today)),
                  stats: [[stats.streak, cardT('streak')], [stats.level, cardT('level')], [earned.length, cardT('badges')]],
                })
              }}>
                <i className="fas fa-image me-2" aria-hidden="true" />{cardT('create')}
              </button>
              <ShareBar
                variant="inline"
                label={t('shareProgress')}
                url={absoluteUrl(locale, '')}
                title={t('shareText', { level: stats.level, rank: ranksT(stats.rank), streak: stats.streak })}
              />
            </div>
          </div>
        </section>

        <section className="col-lg-5" aria-labelledby="cal-title">
          <div className="glass p-3 p-md-4 h-100">
            <h2 id="cal-title" className="app-section-title">{t('last4')}</h2>
            <div className="streak-cal" role="img" aria-label={`${t('last4')}: ${t('days', { count: days.filter((k) => stats.dayInfo[k]?.streakDay).length })}`}>
              {days.map((k) => <span key={k} className={`${level(k)} ${k === today ? 'today' : ''}`} title={`${fmt.date(k)}${level(k) === 'frozen' ? ` · ${t('frozenDay')}` : ''}`} />)}
            </div>
            <ul className="cal-legend list-unstyled d-flex flex-wrap gap-3 small muted mt-3 mb-2">
              <li><span className="l2" /> {t('legendActive')}</li>
              <li><span className="l3" /> {t('legendPerfect')}</li>
              <li><span className="frozen" /> {t('frozenDay')}</li>
            </ul>
            <div className="stat-pill mt-2">
              <Icon3D name="freeze" size={34} />
              <span><strong className="small d-block" style={{ fontSize: '0.9rem' }}>{stats.freezesLeft > 0 ? t('freezeReady') : t('freezeUsed')}</strong><small>{t('freezeHelp')}</small></span>
            </div>
          </div>
        </section>

        <WeekRecap state={state} member={member} stats={stats} onShare={setCard} />
        <InviteFriends state={state} />

        <section className="col-12" aria-labelledby="badges-title">
          <div className="glass p-3 p-md-4">
            <div className="d-flex justify-content-between align-items-baseline flex-wrap gap-2 mb-3">
              <h2 id="badges-title" className="app-section-title m-0">{t('badgesTitle')}</h2>
              <span className="muted small">{t('badgesEarned', { earned: earned.length, total: ids.length })}</span>
            </div>
            <ul className="badge-grid">
              {order.map((b) => {
                const on = stats.badges[b]
                return (
                  <li key={b}>
                    <div className={`badge-card ${on ? 'earned' : ''}`}>
                      <Icon3D name={BADGES[b].icon} tier={on ? BADGES[b].tier : undefined} size={64} locked={!on} />
                      <h3>{badgesT(`${b}.name`)}</h3>
                      <p>{badgesT(`${b}.desc`)}</p>
                      <p className="mt-1" style={{ color: on ? 'var(--color-gold)' : undefined }}>
                        {on ? t('earnedOn', { date: fmt.date(on) }) : <><i className="fas fa-lock me-1" aria-hidden="true" />{t('lockedHint')}</>}
                      </p>
                    </div>
                  </li>
                )
              })}
            </ul>
          </div>
        </section>

        {board.length > 1 && (
          <section className="col-12" aria-labelledby="board-title">
            <div className="glass p-3 p-md-4">
              <h2 id="board-title" className="app-section-title">{t('leaderboard')}</h2>
              <ol className="list-unstyled d-grid gap-2 mb-0">
                {board.map(({ m, s }, i) => (
                  <li key={m.id} className="task">
                    <span className="fw-bold" style={{ width: '1.6rem', color: i === 0 ? 'var(--color-gold)' : undefined }}>{i + 1}</span>
                    <Avatar member={m} />
                    <span className="task-body"><span className="task-name d-block">{m.name}</span><span className="task-meta d-block mb-0">{t('level', { level: s.level })} · {ranksT(s.rank)}</span></span>
                    <span className="text-end small"><strong className="d-block">{t('xp', { xp: s.xp })}</strong><span className="muted"><i className="fas fa-fire me-1" style={{ color: 'var(--warning)' }} aria-hidden="true" />{fmt.num(s.streak)}<span className="visually-hidden"> {t('streak')}</span></span></span>
                  </li>
                ))}
              </ol>
            </div>
          </section>
        )}
      </div>
    </>
  )
}

function WeekRecap({ state, member, stats, onShare }) {
  const t = useTranslations('growth')
  const cardT = useTranslations('shareCard')
  const fb = useTranslations('feedback')
  const locale = useLocale()
  const fmt = useFormat()
  const today = dayKey()
  const thisWeek = weekKey(today)
  const [start, setStart] = useState(() => recapWeekStart(today))
  const r = useMemo(() => weekRecap(member, state, start, stats), [member, state, start, stats])
  const prev = useMemo(() => weekRecap(member, state, addDays(start, -7), stats), [member, state, start, stats])
  const wd = new Intl.DateTimeFormat(intlLocale(locale), { weekday: 'short' })
  const delta = r.activeDays - prev.activeDays

  useEffect(() => {
    if (window.location.hash === '#week') {
      track('recap_open')
      document.getElementById('week')?.scrollIntoView({ block: 'start' })
    }
  }, [])
  useEffect(() => {
    const key = `recap:${recapWeekStart(today)}`
    if (!(state.seenBadges[member.id] || []).includes(key)) actions.markBadgesSeen(member.id, [key])
  }, [member.id]) // eslint-disable-line react-hooks/exhaustive-deps

  const share = () => onShare({
    name: member.name, emoji: memberSign(member, locale)?.emoji, color: member.color, week: r.days,
    headline: t('recapHeadline', { active: r.activeDays }),
    sub: `${fmt.date(r.weekStart)} – ${fmt.date(r.weekEnd)}`,
    stats: [[r.perfectDays, t('perfectDays')], [r.tasksDone, t('tasksDone')], [r.xp, 'XP']],
  })

  return (
    <section id="week" className="col-12" aria-labelledby="week-title" style={{ scrollMarginTop: '5rem' }}>
      <div className="glass p-3 p-md-4">
        <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3">
          <div>
            <h2 id="week-title" className="app-section-title m-0">{t('weekTitle')}</h2>
            <span className="muted small">{fmt.date(r.weekStart)} – {fmt.date(r.weekEnd)}</span>
          </div>
          <div className="zodiac-toggle" role="group" aria-label={t('weekTitle')}>
            <button type="button" className={start !== thisWeek ? 'active' : ''} aria-pressed={start !== thisWeek} onClick={() => setStart(addDays(thisWeek, -7))}>{t('lastWeek')}</button>
            <button type="button" className={start === thisWeek ? 'active' : ''} aria-pressed={start === thisWeek} onClick={() => setStart(thisWeek)}>{t('thisWeek')}</button>
          </div>
        </div>
        <div className="row g-3 align-items-end">
          <div className="col-md-6">
            <ol className="week-bars list-unstyled" aria-label={t('recapHeadline', { active: r.activeDays })}>
              {r.days.map((d) => {
                const [y, m, dd] = d.key.split('-').map(Number)
                const v = d.total ? d.done / d.total : 0
                const h = d.frozen && !d.done ? 25 : d.done ? Math.max(8, v * 100) : 0
                return (
                  <li key={d.key} className={`${d.perfect ? 'perfect' : ''} ${d.frozen && !d.done ? 'frozen' : ''} ${d.key === today ? 'today' : ''} ${d.key > today ? 'future' : ''}`}>
                    <span className="bar" title={`${fmt.date(d.key)}: ${d.done}/${d.total}`}><span style={{ height: `${h}%` }} /></span>
                    <span className="day">{wd.format(new Date(y, m - 1, dd))}</span>
                  </li>
                )
              })}
            </ol>
          </div>
          <div className="col-md-6">
            <div className="row g-2">
              <div className="col-6"><div className="stat-pill"><Icon3D name="flame" size={34} /><span><strong>{fmt.num(r.activeDays)}/{fmt.num(7)}</strong><small>{t('activeDays')}</small></span></div></div>
              <div className="col-6"><div className="stat-pill"><Icon3D name="trophy" size={34} /><span><strong>{fmt.num(r.perfectDays)}</strong><small>{t('perfectDays')}</small></span></div></div>
              {r.totals.mantra > 0 && <div className="col-6"><div className="stat-pill"><Icon3D name="om" size={34} /><span><strong>{fmt.num(r.totals.mantra)}</strong><small>{t('mantraDays')}</small></span></div></div>}
              {r.totals.color > 0 && <div className="col-6"><div className="stat-pill"><Icon3D name="palette" size={34} /><span><strong>{fmt.num(r.totals.color)}</strong><small>{t('colorDays')}</small></span></div></div>}
              {r.totals.mood > 0 && <div className="col-6"><div className="stat-pill"><Icon3D name="moon" size={34} /><span><strong>{fmt.num(Math.round((r.totals.moodSum / r.totals.mood) * 10) / 10)}/5</strong><small>{t('avgMood')}</small></span></div></div>}
            </div>
            <p className="small muted mt-2 mb-2">
              {prev.tasksDone ? (delta > 0 ? t('better', { count: delta }) : delta < 0 ? t('fewer', { count: -delta }) : t('same')) : t('firstWeek')}
              {r.best && <> · {t('bestDay', { day: fmt.date(r.best.key) })}</>}
            </p>
            <button type="button" className="btn btn-gold btn-sm px-3" style={{ color: '#1a0533' }} onClick={share} disabled={!r.tasksDone}>
              <i className="fas fa-image me-2" aria-hidden="true" />{t('shareWeek')}
            </button>
            <Link href="/feedback?from=recap" className="btn btn-link btn-sm muted ms-2">{fb('recapCta')}</Link>
          </div>
        </div>
      </div>
    </section>
  )
}

function InviteFriends({ state }) {
  const t = useTranslations('growth')
  const locale = useLocale()
  const [link, setLink] = useState('')
  const [copied, setCopied] = useState(false)
  const announce = useAnnounce()
  const [canShare, setCanShare] = useState(false)
  useEffect(() => {
    setLink(withRef(absoluteUrl(locale, '').replace(siteUrl, window.location.origin), myCode()))
    setCanShare(Boolean(navigator.share))
    refreshJoins()
  }, [locale])
  const joins = (state.referral?.dates || []).length
  const next = AMBASSADOR_TIERS.find((n) => joins < n)
  const owner = state.members.find((m) => m.id === ownerId(state))
  const message = t('inviteMessage')
  const copy = async () => {
    try { await navigator.clipboard.writeText(link); setCopied(true); announce(t('copied')); setTimeout(() => setCopied(false), 2500); track('ref_share', 'copy') } catch { /* blocked */ }
  }
  const share = async () => { track('ref_share', 'native'); try { await navigator.share({ title: 'ZodiacSign', text: message, url: link }) } catch { /* cancelled */ } }
  return (
    <section className="col-12" aria-labelledby="invite-title">
      <div className="glass p-3 p-md-4 invite-card">
        <div className="d-flex align-items-center gap-3 mb-2">
          <Icon3D name="family" size={52} tier={joins >= 10 ? 'gold' : joins >= 3 ? 'silver' : joins >= 1 ? 'bronze' : undefined} />
          <div>
            <h2 id="invite-title" className="app-section-title m-0">{t('inviteTitle')}</h2>
            <span className="muted small">{t('inviteText', { name: owner?.name || '' })}</span>
          </div>
        </div>
        <div className="d-flex flex-wrap align-items-center gap-2 mb-2">
          <input className="form-control form-control-sm bg-transparent text-reset invite-link" readOnly value={link} aria-label={t('inviteLink')} onFocus={(e) => e.target.select()} />
          <a className="btn btn-sm wa-follow" href={link ? `https://wa.me/?text=${encodeURIComponent(`${message} ${link}`)}` : undefined} target="_blank" rel="noopener noreferrer" onClick={() => track('ref_share', 'whatsapp')}>
            <i className="fab fa-whatsapp me-1" aria-hidden="true" />WhatsApp
          </a>
          {canShare && <button type="button" className="btn btn-sm btn-outline-cosmic" onClick={share}><i className="fas fa-share-nodes me-1" aria-hidden="true" />{t('share')}</button>}
          <button type="button" className="btn btn-sm btn-outline-cosmic" onClick={copy}><i className={`fas ${copied ? 'fa-check' : 'fa-link'} me-1`} aria-hidden="true" />{copied ? t('copied') : t('copy')}</button>
        </div>
        <p className="small mb-0" role="status">
          <strong>{t('joined', { count: joins })}</strong>
          {next ? <span className="muted"> · {t('nextTier', { count: next - joins, tier: t(`tier${next}`) })}</span> : <span className="muted"> · {t('allTiers')}</span>}
        </p>
        <p className="muted mb-0 mt-1" style={{ fontSize: '0.75rem' }}>{t('invitePrivacy')}</p>
      </div>
    </section>
  )
}
