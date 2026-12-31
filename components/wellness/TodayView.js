'use client'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useTranslations, useLocale } from 'next-intl'
import { Link } from '@/i18n/navigation'
import { useWellness, actions } from '@/lib/wellness/store'
import { scrollBehavior } from '@/lib/motion'
import SignGlyph from '@/components/SignGlyph'
import {
  TASKS, dayKey, targetsFor, evaluateDay, rings, memberStats, familyStreakDays,
  availablePlans, planDefs, XP_PER_TASK, XP_PERFECT_DAY, BADGES, STREAK_MILESTONES, weekRecap, recapWeekStart,
} from '@/lib/wellness/engine'
import { buildIcs, withDefaults, DEFAULT_QUIET } from '@/lib/wellness/ics'
import { track } from '@/lib/analytics'
import WhatsAppFollow from '@/components/WhatsAppFollow'
import dynamic from 'next/dynamic'
import { useCosmic } from '@/components/cosmic/useCosmic'
import { GuidanceCard, PlanetsCard, RemediesCard, MoodCard, ShareGuidance, Swatch, dayAdvice, useFmt, guidanceText } from '@/components/cosmic/Guidance'

// Astronomy code is ~110 kB: load it after the checklist.
const PanchangCard = dynamic(() => import('@/components/astro/Panchang').then((m) => m.PanchangCard), { ssr: false })
import { getDailyHoroscope } from '@/lib/dailyHoroscope'
import { absoluteUrl } from '@/lib/seo'
import Icon3D from '@/components/Icon3D'
import Rings, { RING_COLORS } from './Rings'
import Confetti from './Confetti'
import Celebration from './Celebration'
import ShareCardSheet from './ShareCard'
import MemberSheet from './MemberSheet'
import BackupCard from '@/components/account/BackupCard'
import { Avatar, MemberStrip, activeMember, memberSign, haptic, useFormat, Disclaimer, SaveNotice } from './shared'
import { intlLocale, timeOptions } from '@/i18n/routing'
import Skeleton from '@/components/Skeleton'
import { useAnnounce } from '@/components/LiveRegion'
import PushAsk, { clockLabel } from './PushAsk'
import { readSignPush, writeSignPush, claimForToday } from '@/lib/push/signRecord'
import { VAPID_PUBLIC_KEY, pushRegistration, pushStatus, requestSubscription, postSubscription, readOpens, suggestMorning, readHint, writeHint, updateAsk, earn } from '@/lib/push/device'

const TASK_ORDER = ['horoscope', 'panchang', 'color', 'do', 'mantra', 'intention', 'mood']
const MOODS = ['😞', '😕', '😐', '🙂', '😄']
const PLAN_ICON = { mantra: 'om', intention: 'eye', mood: 'moon', panchang: 'calendar', color: 'palette' }

/** Tithi number 1–30 → key in astro.names.tithi and its paksha. */
export function tithiName(a, n) {
  if (!n) return null
  const k = ((n - 1) % 15) + 1
  return `${a(n <= 15 ? 'shukla' : 'krishna')} ${a(`names.tithi.${k === 15 ? (n === 15 ? 14 : 15) : k - 1}`)}`
}

export default function TodayView() {
  const state = useWellness()
  const t = useTranslations('app')
  const [sheet, setSheet] = useState(false)
  // Arrived from a sign page's "Set up a morning reminder" (?from=kit; not ?ref=, which is the referral code): say how reminders start.
  const [fromKit, setFromKit] = useState(false)
  useEffect(() => { setFromKit(new URLSearchParams(window.location.search).get('from') === 'kit') }, [])

  // Before the profiles are read (server render and first paint): the empty screen for a
  // new visitor, the skeleton for someone with saved profiles. ProfilesScript marks <html>
  // before paint, so each sees only theirs and the text paints with the page.
  if (!state || !state.members.length) {
    const pre = state ? '' : ' pre-new'
    return (
      <AppShell>
        {!state && <div className="pre-returning"><Skeleton variant="today" /></div>}
        <section id="today-empty" className={`glass empty-hero${pre}`} aria-labelledby="today-title">
          <div className="icon-cluster" aria-hidden="true">
            {['star', 'moon', 'palette', 'gem', 'planet', 'om'].map((n) => <Icon3D key={n} name={n} size={56} />)}
          </div>
          <h1 id="today-title" className="app-title mb-3">{t('emptyTitle')}</h1>
          <p className="muted mx-auto mb-4" style={{ maxWidth: 520 }}>{t('emptyText')}</p>
          {fromKit && (
            <p className="mx-auto mb-4 small" style={{ maxWidth: 520 }}>
              <i className="fas fa-bell me-2" style={{ color: 'var(--color-gold)' }} aria-hidden="true" />{t('emptyReminderHint')}
            </p>
          )}
          <button type="button" className="btn btn-gold btn-lg px-5" style={{ color: '#1a0533' }} onClick={() => setSheet(true)}>
            <i className="fas fa-plus me-2" aria-hidden="true" />{t('addFirst')}
          </button>
        </section>
        <MemberSheet open={sheet} isFirst onClose={() => setSheet(false)} />
        <Disclaimer className={pre} />
      </AppShell>
    )
  }
  return <Dashboard state={state} />
}

function AppShell({ children }) {
  return <div className="app-shell"><div className="container" style={{ maxWidth: 1100 }}>{children}</div></div>
}

function Dashboard({ state }) {
  const t = useTranslations('app')
  const tasksT = useTranslations('tasks')
  const plansT = useTranslations('plans')
  const ranksT = useTranslations('ranks')
  const badgesT = useTranslations('badges')
  const remT = useTranslations('reminders')
  const cardT = useTranslations('shareCard')
  const c = useTranslations('cosmic')
  const a = useTranslations('astro')
  const [shareData, setShareData] = useState(null)
  const locale = useLocale()
  const fmt = useFormat()
  const announce = useAnnounce()
  const pctFmt = useMemo(() => new Intl.NumberFormat(intlLocale(locale), { style: 'percent', maximumFractionDigits: 0 }), [locale])
  const member = activeMember(state)
  const cosmic = useCosmic(member, 'all')
  const f = useFmt(cosmic?.where?.tz || 'Asia/Kolkata')
  const today = dayKey()
  const logs = state.logs[member.id] || {}
  const day = logs[today] || {}
  const plan = state.plans[member.id]
  const targets = day._t || targetsFor(member, plan, logs, today)
  const ev = evaluateDay(day, targets)
  const ring = rings(day, targets)
  const fsd = useMemo(() => familyStreakDays(state, today), [state, today])
  const stats = useMemo(() => memberStats(member, state, today, fsd), [member, state, today, fsd])
  const sign = memberSign(member, locale)
  const horoscope = sign ? getDailyHoroscope(sign.slug, new Date(), locale) : null
  const taskIds = TASK_ORDER.filter((id) => id in targets)
  const guide = cosmic?.day || null
  const advice = guide ? dayAdvice(c, guide, member, f) : null
  const remedy = cosmic?.profile?.remedy

  // Feedback: XP toast, confetti, celebration for new badges / level-ups.
  const [toast, setToast] = useState(null)
  const [confetti, setConfetti] = useState(0)
  const [popped, setPopped] = useState(null)
  const seen = state.seenBadges[member.id] || []
  const unseen = Object.keys(stats.badges).filter((b) => !seen.includes(b))
  const levelKey = `level:${stats.level}`
  const levelUp = stats.level > 1 && !seen.includes(levelKey) && seen.some((s) => s.startsWith('level:'))
  const prevEv = useRef(ev)
  // Hold celebrations until the person pauses, so a modal never interrupts a tap sequence.
  const [idle, setIdle] = useState(true)
  const idleTimer = useRef(null)
  const touch = () => {
    setIdle(false)
    clearTimeout(idleTimer.current)
    idleTimer.current = setTimeout(() => setIdle(true), 1500)
  }
  useEffect(() => () => clearTimeout(idleTimer.current), [])

  useEffect(() => {
    // Members seeing the dashboard for the first time: record their level silently.
    if (!seen.some((s) => s.startsWith('level:'))) actions.markBadgesSeen(member.id, [levelKey])
  }, [member.id]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const before = prevEv.current
    if (before && ev.done > before.done) {
      const gained = (ev.done - before.done) * XP_PER_TASK + (ev.perfect && !before.perfect ? XP_PERFECT_DAY : 0)
      const text = ev.perfect && !before.perfect ? t('perfectToast', { xp: gained }) : t('xpToast', { xp: gained })
      setToast({ key: Date.now(), text })
      announce(text)
      if (ev.perfect && !before.perfect) { setConfetti((n) => n + 1); haptic([20, 40, 20]) }
    }
    prevEv.current = ev
  }, [ev.done, ev.perfect]) // eslint-disable-line react-hooks/exhaustive-deps

  // Rewards earned before this screen opened (e.g. for an edit on /family) wait in a quiet banner
  // instead of a modal on arrival; anything earned here, on this screen, still celebrates at once.
  const arrival = useRef({})
  if (!arrival.current[member.id]) arrival.current[member.id] = new Set([...unseen, ...(levelUp ? [levelKey] : [])])
  const before = arrival.current[member.id]
  const [viewArrival, setViewArrival] = useState(false)
  const pending = unseen.filter((b) => before.has(b))
  const pendingLevel = levelUp && before.has(levelKey)
  const fresh = unseen.filter((b) => !before.has(b))
  const freshLevel = levelUp && !before.has(levelKey)

  const build = (list, lvl) => {
    // Streak milestones (7, 30, 100, 365 days) get their own sheet and card.
    const milestone = [...STREAK_MILESTONES].reverse().find((n) => list.includes(`streak_${n}`))
    const others = list.filter((b) => b !== `streak_${milestone}`)
    const seenIds = lvl ? [levelKey, ...list] : list
    return milestone
      ? { icon: 'flame', tier: 'gold', milestone, title: t('milestoneTitle', { count: milestone }),
          text: [t('milestoneText', { count: milestone, name: member.name }), ...(lvl ? [t('levelUpTitle', { level: stats.level })] : []), ...others.map((b) => badgesT(`${b}.name`))].join(' · '),
          id: seenIds.join(), seenIds }
      : lvl
      // A level-up and new badges from the same action share one sheet.
      ? { icon: 'rocket', tier: 'gold', title: t('levelUpTitle', { level: stats.level }),
          text: [t('levelUpText', { rank: ranksT(stats.rank) }), ...list.map((b) => badgesT(`${b}.name`))].join(' · '), id: seenIds.join(), seenIds }
      : list.length === 1
        ? { icon: BADGES[list[0]].icon, tier: BADGES[list[0]].tier, title: `${t('badgeTitle')}: ${badgesT(`${list[0]}.name`)}`, text: badgesT(`${list[0]}.desc`), id: list.join(), seenIds }
        : list.length > 1
          // Several badges at once (e.g. a perfect day): one celebration, not a queue of pop-ups.
          ? { icon: 'trophy', tier: 'gold', title: t('badgesUnlocked', { count: list.length }), text: list.map((b) => badgesT(`${b}.name`)).join(' · '), id: list.join(), seenIds }
          : null
  }
  const waiting = build(pending, pendingLevel)
  // One short line for the banner: "Level 2! · New badge: First Step".
  const bannerText = waiting && (waiting.milestone ? waiting.title : [
    pendingLevel && t('levelUpTitle', { level: stats.level }),
    pending.length === 1 ? t('newBadge', { name: badgesT(`${pending[0]}.name`) }) : pending.length > 1 ? t('badgesUnlocked', { count: pending.length }) : null,
  ].filter(Boolean).join(' · '))
  const celebrate = viewArrival && waiting ? waiting : idle ? build(fresh, freshLevel) : null
  useEffect(() => { if (!waiting) setViewArrival(false) }, [Boolean(waiting)]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (celebrate) setConfetti((n) => n + 1) }, [celebrate?.id]) // eslint-disable-line react-hooks/exhaustive-deps

  const [remKey, setRemKey] = useState(0)
  const setValue = (id, value) => {
    touch()
    if (value != null && value !== false) updateAsk(earn) // first ritual ticked: a moment to offer reminders
    actions.log(member.id, id, value)
    haptic()
    setPopped(id)
    setTimeout(() => setPopped(null), 500)
  }

  const hour = new Date().getHours()
  const greeting = t(hour < 12 ? 'greetingMorning' : hour < 17 ? 'greetingAfternoon' : 'greetingEvening', { name: member.name })
  const pct = (v) => pctFmt.format(v || 0)

  // What each ritual means today, from the person's own chart where we have it.
  const metaFor = (id) => {
    if (id === 'panchang' && guide?.tithi) return tasksT('panchang.metaLive', { tithi: tithiName(a, guide.tithi), range: f.range(guide.rahuKaal) })
    if (id === 'color' && guide) return <>{tasksT('color.metaLive')} {guide.colors.map((k) => <Swatch key={k} color={k} label={c(`colors.${k}`)} />)}</>
    if (id === 'do' && advice?.mainDo) return advice.mainDo
    if (id === 'mantra' && remedy) return tasksT('mantra.metaLive', { mantra: c(`mantra.${remedy.planet}`) })
    if (id === 'intention' && guide?.number) return tasksT('intention.metaLive', { theme: c(`numTheme.${guide.number}`) })
    return tasksT(`${id}.meta`)
  }

  // Nudge: one helpful next step.
  let nudge
  const yesterday = new Date(); yesterday.setDate(yesterday.getDate() - 1)
  if (ev.perfect) nudge = { icon: 'trophy', text: t('nudgeDone') }
  else if (stats.frozenDays.includes(dayKey(yesterday)) && !ev.streakDay) nudge = { icon: 'freeze', text: t('nudgeFrozen') }
  else if (stats.streak > 0 && !ev.streakDay) nudge = { icon: 'flame', text: t('nudgeStreak', { count: stats.streak, left: Math.max(1, Math.min(3, ev.total) - ev.done) }) }
  else if (guide?.chandrashtama) nudge = { icon: 'moon', text: t('nudgeCaution') }
  else if ('color' in targets && day.color !== true && hour < 12 && guide) nudge = { icon: 'palette', text: t('nudgeColor', { color: c(`colors.${guide.luckyColor}`) }) }
  else if ('mantra' in targets && day.mantra !== true && hour >= 17 && remedy) nudge = { icon: 'om', text: t('nudgeMantra', { mantra: c(`mantra.${remedy.planet}`) }) }
  else if ('mood' in targets && typeof day.mood !== 'number' && hour >= 19) nudge = { icon: 'moon', text: t('nudgeMood') }
  else nudge = { icon: 'star', text: t('nudgeGuide') }

  return (
    <AppShell>
      <Confetti fire={confetti} />
      {/* Visual only: the shared live region announces the same text. */}
      {toast && <div key={toast.key} className="xp-toast" aria-hidden="true">{toast.text}</div>}
      {celebrate && (
        <Celebration open icon={celebrate.icon} tier={celebrate.tier} title={celebrate.title} text={celebrate.text} cta={t('awesome')}
          shareLabel={cardT('shareNow')}
          onShare={() => setShareData({
            name: member.name, emoji: sign?.emoji, color: member.color, rings: ring,
            headline: celebrate.milestone ? cardT('milestoneHeadline', { count: celebrate.milestone }) : celebrate.title,
            sub: celebrate.milestone ? cardT('milestoneSub') : celebrate.text,
            stats: [[stats.streak, cardT('streak')], [stats.level, cardT('level')], [Object.keys(stats.badges).length, cardT('badges')]],
          })}
          onClose={() => { actions.markBadgesSeen(member.id, celebrate.seenIds); setViewArrival(false) }} />
      )}

      <ShareCardSheet open={Boolean(shareData)} data={shareData} onClose={() => setShareData(null)} />
      <header className="d-flex flex-wrap align-items-end justify-content-between gap-2 mb-3">
        <div>
          <h1 className="app-title">{greeting}</h1>
          <p className="app-subtitle">{t('todaySubtitle')}</p>
        </div>
        <Link href="/achievements" className="stat-pill text-decoration-none text-reset">
          <Icon3D name="rocket" size={34} />
          <span><strong>{t('level', { level: stats.level })}</strong><small>{ranksT(stats.rank)} · {t('xp', { xp: stats.xp })}</small></span>
        </Link>
      </header>

      <SaveNotice />
      {waiting && !viewArrival && (
        <div className="reward-banner glass d-flex align-items-center gap-2 p-2 ps-3 mb-3">
          <Icon3D name={waiting.icon} tier={waiting.tier} size={40} />
          <strong className="flex-grow-1 small">{bannerText}</strong>
          <button type="button" className="btn btn-sm btn-outline-cosmic icon-btn px-3" onClick={() => setViewArrival(true)}>{t('view')}</button>
          <button type="button" className="btn btn-link text-reset icon-btn p-0" aria-label={t('dismissBadgeBanner')}
            onClick={() => actions.markBadgesSeen(member.id, waiting.seenIds)}>
            <i className="fas fa-xmark" aria-hidden="true" />
          </button>
        </div>
      )}
      <RecapBanner state={state} member={member} stats={stats} t={t} />
      <MemberStrip
        state={state}
        onSelect={(id) => actions.setActive(id)}
        trailing={<Link href="/family" className="member-chip text-decoration-none"><span className="avatar" style={{ '--avatar': 'rgba(255,255,255,0.12)' }} aria-hidden="true">+</span>{t('addAnother')}</Link>}
      />

      <div className="row g-3 mt-1">
        {/* Rings + stats */}
        <section className="col-lg-5" aria-labelledby="progress-title">
          <div className="glass p-3 p-md-4 h-100">
            <h2 id="progress-title" className="visually-hidden">{t('progressTitle')}</h2>
            <div className="d-flex align-items-center gap-3">
              <Rings key={member.id} values={ring} label={t('ringsLabel', { know: pct(ring.know), align: pct(ring.align), spirit: pct(ring.spirit) })} />
              <div className="ring-legend">
                {['know', 'align', 'spirit'].map((k) => (
                  <span key={k} style={{ '--dot': RING_COLORS[k][1] }}>{t(`ring.${k}`)} {ring[k] == null ? '–' : pct(ring[k])}</span>
                ))}
                <strong className="mt-1">{t('doneCount', { done: ev.done, total: ev.total })}</strong>
              </div>
            </div>
            <div className="row g-2 mt-3">
              <div className="col-6">
                <div className="stat-pill"><Icon3D name="flame" size={36} /><span><strong>{t('days', { count: stats.streak })}</strong><small>{t('streak')}</small></span></div>
              </div>
              <div className="col-6">
                <div className="stat-pill"><Icon3D name="medal" size={36} /><span><strong>{fmt.num(Object.keys(stats.badges).length)}</strong><small>{t('badgesTitle')}</small></span></div>
              </div>
              <div className="col-12">
                <p className={`freeze-status small mb-0 d-flex align-items-center gap-2 ${stats.freezesLeft > 0 ? 'ready' : ''}`} title={t('freezeHelp')}>
                  <Icon3D name="freeze" size={18} />
                  <span>{stats.freezesLeft > 0 ? t('freezeReady') : t('freezeUsed')}<span className="visually-hidden">. {t('freezeHelp')}</span></span>
                </p>
              </div>
            </div>
            <div className="mt-3">
              <div className="d-flex justify-content-between small muted mb-1">
                <span>{t('level', { level: stats.level })}</span>
                <span>{t('toNext', { xp: stats.levelCeil - stats.xp, next: stats.level + 1 })}</span>
              </div>
              <div className="xp-bar" role="progressbar" aria-valuemin={stats.levelFloor} aria-valuemax={stats.levelCeil} aria-valuenow={stats.xp} aria-label={t('xp', { xp: stats.xp })}>
                <span style={{ width: `${((stats.xp - stats.levelFloor) / (stats.levelCeil - stats.levelFloor)) * 100}%` }} />
              </div>
            </div>
            <div className="tip mt-3" role="note">
              <Icon3D name={nudge.icon} size={36} />
              <div><strong className="d-block small" style={{ color: 'var(--color-gold)' }}>{t('nudgeTitle')}</strong><span className="small">{nudge.text}</span></div>
            </div>
          </div>
        </section>

        {/* Ritual checklist */}
        <section className="col-lg-7" aria-labelledby="checklist-title">
          <div className="glass p-3 p-md-4 h-100">
            <div className="d-flex justify-content-between align-items-center">
              <h2 id="checklist-title" className="app-section-title" tabIndex={-1}>{t('checklist')}</h2>
              <span className="muted small">{fmt.date(today)}</span>
            </div>
            <ul className="task-list">
              {taskIds.map((id) => (
                <Task key={id} id={id} value={day[id]} done={ev.doneIds.includes(id)} popped={popped === id}
                  name={tasksT(`${id}.name`)} meta={metaFor(id)} moodLabel={(n) => tasksT(`mood.level.${n}`)}
                  onChange={(v) => setValue(id, v)} onClear={() => { setValue(id, null); announce(t('moodCleared')) }} t={t} />
              ))}
            </ul>
          </div>
        </section>

        {/* Soft ask for the morning notification (after a value moment; below the checklist so nothing moves under a tap) */}
        <PushAsk state={state} held={!idle || Boolean(celebrate) || fresh.length > 0 || freshLevel} onSubscribed={() => setRemKey((k) => k + 1)} />

        {/* Daily / weekly / monthly guidance from the person's Moon sign */}
        {member.dob && !cosmic && <section className="col-12"><div className="glass p-3 p-md-4"><Skeleton variant="card" label={c('loading')} /></div></section>}
        <GuidanceCard data={cosmic} member={member}>
          {guide && advice && <ShareGuidance text={guidanceText({ c, a, f, member, guide, advice, profile: cosmic.profile, url: absoluteUrl(locale, '/today') })} onShare={() => track('guide_share')} />}
        </GuidanceCard>

        {/* Horoscope */}
        {sign && horoscope && (
          <section className="col-lg-6" aria-labelledby="h-title">
            <div className="glass p-3 p-md-4 h-100">
              <div className="d-flex align-items-center gap-3 mb-2">
                <SignGlyph sign={sign} size={56} />
                <div>
                  <h2 id="h-title" className="app-section-title m-0">{t('horoscopeTitle', { sign: sign.name })}</h2>
                  <span className="muted small">{sign.dates[member.system || 'tropical']}</span>
                </div>
              </div>
              <p className="mb-2">{horoscope.daily.general}</p>
              <ul className="guide-list mb-3">
                <li><strong>{t('loveL')}</strong> {horoscope.daily.love}</li>
                <li><strong>{t('careerL')}</strong> {horoscope.daily.career}</li>
              </ul>
              <Link href={`/signs/${sign.slug}`} className="btn btn-cosmic btn-sm px-4" onClick={() => 'horoscope' in targets && actions.log(member.id, 'horoscope', true)}>
                <i className="fas fa-moon me-2" aria-hidden="true" />{t('readFull')}
              </Link>
              <WhatsAppFollow compact />
            </div>
          </section>
        )}

        {/* Panchang + moon */}
        <PanchangCard member={member} />

        {/* Planets today, remedies, mood vs Moon */}
        <PlanetsCard data={cosmic} />
        <RemediesCard data={cosmic} />
        {'mood' in targets && <MoodCard data={cosmic} logs={logs} />}

        {/* Plan */}
        <PlanCard member={member} stats={stats} t={t} plansT={plansT} tasksT={tasksT} />

        {/* Family today */}
        {state.members.length > 1 && <FamilyToday state={state} today={today} t={t} />}

        {/* Back up with Google (guests with profiles) */}
        <BackupCard members={state.members.length} />

        {/* Reminders */}
        <Reminders key={remKey} state={state} t={t} remT={remT} locale={locale} />
      </div>
      <Disclaimer />
    </AppShell>
  )
}

// From Sunday evening to Wednesday: "your week is ready", until the recap is opened.
function RecapBanner({ state, member, stats, t }) {
  const fmt = useFormat()
  const now = new Date()
  const today = dayKey(now)
  const dow = now.getDay()
  const show = (dow === 0 && now.getHours() >= 17) || (dow >= 1 && dow <= 3)
  const start = recapWeekStart(today)
  const seen = (state.seenBadges[member.id] || []).includes(`recap:${start}`)
  if (!show || seen) return null
  const r = weekRecap(member, state, start, stats)
  if (!r.tasksDone) return null
  return (
    <Link href="/achievements#week" className="recap-banner glass d-flex align-items-center gap-3 p-3 mb-3 text-decoration-none text-reset">
      <Icon3D name="trophy" size={44} />
      <span className="flex-grow-1">
        <strong className="d-block">{t('recapReady')}</strong>
        <span className="small muted">{t('recapLine', { active: r.activeDays, from: fmt.date(r.weekStart), to: fmt.date(r.weekEnd) })}</span>
      </span>
      <i className="fas fa-chevron-right" aria-hidden="true" />
    </Link>
  )
}

function Task({ id, value, done, popped, name, meta, moodLabel, onChange, onClear, t }) {
  const def = TASKS[id]
  const cls = `task ${done ? 'done' : ''} ${popped ? 'pop' : ''} ${def.kind === 'scale' ? 'task-scale' : ''}`
  if (def.kind === 'check') {
    // The whole row is the toggle: name and details are its label and description.
    return (
      <li className={cls}>
        <button type="button" className="task-row" aria-pressed={value === true} aria-labelledby={`task-${id}-name task-${id}-meta`} onClick={() => onChange(value !== true)}>
          <Icon3D name={def.icon} size={46} />
          <span className="task-body">
            <span id={`task-${id}-name`} className="task-name d-block">{name}</span>
            <span id={`task-${id}-meta`} className="task-meta d-block">{meta}</span>
          </span>
          <span className="check-btn" aria-hidden="true"><i className="fas fa-check" /></span>
        </button>
      </li>
    )
  }
  return (
    <li className={cls}>
      <Icon3D name={def.icon} size={46} />
      <div className="task-body">
        <span className="task-name d-block">{name}</span>
        <span className="task-meta d-block">{meta}</span>
        {def.kind === 'scale' && (
          // Native radios: one Tab stop, arrow keys move the choice; "Clear" removes it.
          <div className="d-flex flex-wrap align-items-center gap-2">
            <fieldset className="mood-scale">
              <legend className="visually-hidden">{name}</legend>
              {MOODS.map((emoji, i) => (
                <span key={i}>
                  <input type="radio" className="visually-hidden" name={id} id={`${id}-${i + 1}`} value={i + 1}
                    checked={value === i + 1} onChange={() => onChange(i + 1)} />
                  <label htmlFor={`${id}-${i + 1}`} className="mood-opt" title={moodLabel(i + 1)}>
                    <span aria-hidden="true">{emoji}</span>
                    <span className="visually-hidden">{moodLabel(i + 1)}</span>
                  </label>
                </span>
              ))}
            </fieldset>
            {typeof value === 'number' && (
              <button type="button" className="btn btn-link btn-sm mood-clear p-0" onClick={onClear}>{t('moodClear')}</button>
            )}
          </div>
        )}
      </div>
    </li>
  )
}

function PlanCard({ member, stats, t, plansT, tasksT }) {
  const plan = stats.plan
  const available = availablePlans(member)
  if (!available.length) return null
  const defs = planDefs()
  return (
    <section className="col-lg-6" aria-labelledby="plan-title">
      <div className="glass p-3 p-md-4 h-100">
        {plan ? (
          <>
            <div className="d-flex align-items-center gap-3">
              <Icon3D name={plan.completedOn ? 'crown' : 'medal'} size={52} />
              <div className="flex-grow-1">
                <h2 id="plan-title" className="app-section-title m-0">{t('planTitle')}: {plansT(`${plan.id}.name`)}</h2>
                <span className="muted small">{plansT(`${plan.id}.desc`)}</span>
              </div>
            </div>
            {plan.completedOn ? (
              <p className="mt-3 mb-2">{t('planDone')}</p>
            ) : (
              <>
                <p className="mt-3 mb-0"><strong>{t('planStage', { stage: plan.stage + 1, total: plan.stages.length })}</strong> · {t('planTarget', { target: tasksT(`${plan.task}.unit`, { n: plan.target }) })}</p>
                <p className="muted small mb-0">{t('planHits', { hits: plan.hits, need: plan.need })}</p>
              </>
            )}
            <ol className="plan-steps" aria-label={t('planStage', { stage: Math.min(plan.stage + 1, plan.stages.length), total: plan.stages.length })}>
              {plan.stages.map((s, i) => (
                <li key={i} className={i < plan.stage ? 'done' : i === plan.stage ? 'current' : ''} style={i === plan.stage ? { '--p': `${(plan.hits / plan.need) * 100}%` } : undefined}>
                  <span className="visually-hidden">{tasksT(`${plan.task}.unit`, { n: s })}</span>
                </li>
              ))}
            </ol>
            <div className="d-flex flex-wrap gap-2 mt-3">
              {plan.completedOn && available.filter((p) => p !== plan.id).map((p) => (
                <button key={p} type="button" className="btn btn-sm btn-cosmic" onClick={() => actions.startPlan(member.id, p)}>{plansT(`${p}.name`)}</button>
              ))}
              <button type="button" className="btn btn-sm btn-outline-cosmic" onClick={() => actions.startPlan(member.id, null)}>{t('stopPlan')}</button>
            </div>
          </>
        ) : (
          <>
            <div className="d-flex align-items-center gap-3 mb-2">
              <Icon3D name="medal" size={52} />
              <div>
                <h2 id="plan-title" className="app-section-title m-0">{t('planNoneTitle')}</h2>
                <span className="muted small">{t('planNoneText', { need: 5 })}</span>
              </div>
            </div>
            <ul className="list-unstyled d-grid gap-2 mb-0 mt-3">
              {available.map((p, i) => (
                <li key={p} className="task">
                  <Icon3D name={PLAN_ICON[defs[p].task]} size={38} />
                  <div className="task-body"><span id={`plan-${p}-name`} className="task-name d-block">{plansT(`${p}.name`)}</span><span className="task-meta d-block mb-0">{plansT(`${p}.desc`)}</span></div>
                  {/* Only the first (recommended) plan is the gold primary action. */}
                  <button type="button" className={`btn btn-sm px-3 ${i === 0 ? 'btn-gold' : 'btn-outline-cosmic'}`} aria-describedby={`plan-${p}-name`} onClick={() => { haptic(); actions.startPlan(member.id, p) }}>{t('startPlan')}</button>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </section>
  )
}

function FamilyToday({ state, today, t }) {
  const fmt = useFormat()
  const rows = state.members.map((m) => {
    const logs = state.logs[m.id] || {}
    const targets = logs[today]?._t || targetsFor(m, state.plans[m.id], logs, today)
    return { m, ev: evaluateDay(logs[today], targets) }
  })
  const done = rows.reduce((a, r) => a + r.ev.done, 0)
  const total = rows.reduce((a, r) => a + r.ev.total, 0)
  return (
    <section className="col-lg-6" aria-labelledby="fam-title">
      <div className="glass p-3 p-md-4 h-100">
        <div className="d-flex align-items-center gap-3 mb-3">
          <Icon3D name="family" size={48} />
          <div>
            <h2 id="fam-title" className="app-section-title m-0">{t('familyToday')}</h2>
            <span className="muted small">{t('familyTodayText', { done, total })}</span>
          </div>
        </div>
        <ul className="list-unstyled d-grid gap-2 mb-0">
          {rows.map(({ m, ev }) => (
            <li key={m.id}>
              <button type="button" className="w-100 d-flex align-items-center gap-2 bg-transparent border-0 text-reset p-0 text-start" style={{ minHeight: 44 }} onClick={() => { actions.setActive(m.id); window.scrollTo({ top: 0, behavior: scrollBehavior() }) }}>
                <Avatar member={m} />
                <span className="flex-grow-1">
                  <span className="d-flex justify-content-between small"><strong>{m.name}</strong><span className="muted">{fmt.num(ev.done)}/{fmt.num(ev.total)}</span></span>
                  <span className="task-progress d-block mt-1"><span style={{ width: `${ev.total ? (ev.done / ev.total) * 100 : 0}%`, '--bar': 'linear-gradient(90deg,#d4af37,#f472b6)' }} /></span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}

// Start of tomorrow's quiet-hours end (or 07:00) as a Date, for "pause until tomorrow".
function tomorrowMorning(end = '07:00') {
  const [h, m] = end.split(':').map(Number)
  const d = new Date(); d.setDate(d.getDate() + 1); d.setHours(h, m, 0, 0)
  return d
}

function inQuiet(time, q) {
  if (!q?.on || !q.start || !q.end || q.start === q.end) return false
  return q.start < q.end ? time >= q.start && time < q.end : time >= q.start || time < q.end
}

function Reminders({ state, t, remT, locale }) {
  const askT = useTranslations('pushAsk')
  // Nothing saved yet but a sign reminder is on (components/kit/SignReminder): start from its morning time.
  const [list, setList] = useState(() => { const rec = !state.reminders && readSignPush(); return withDefaults(state.reminders).map((r) => (r.id === 'morning' && rec?.time ? { ...r, time: rec.time } : r)) })
  const [quiet, setQuiet] = useState(() => ({ ...DEFAULT_QUIET, ...(state.notify?.quiet || {}) }))
  const pausedUntil = state.notify?.pausedUntil && new Date(state.notify.pausedUntil) > new Date() ? new Date(state.notify.pausedUntil) : null
  const fmtTime = (d) => new Intl.DateTimeFormat(intlLocale(locale), { weekday: 'short', ...timeOptions(locale) }).format(d)
  const [saved, setSaved] = useState(false)
  const [push, setPush] = useState('checking') // checking | unsupported | ios | denied | off | on
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState(null)
  const update = (id, patch) => setList((l) => l.map((r) => (r.id === id ? { ...r, ...patch } : r)))
  // Status lines are visual; the shared live region speaks them.
  const announce = useAnnounce()
  useEffect(() => { if (msg?.text) announce(msg.text) }, [msg]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    pushStatus().then(setPush).catch(() => setPush('off'))
  }, [])

  // Timing hint (on device only): the person usually opens the app well away from the morning reminder.
  const [hint, setHint] = useState(null)
  const savedMorning = withDefaults(state.reminders).find((r) => r.id === 'morning')
  useEffect(() => {
    setHint(push === 'on' && savedMorning?.on ? suggestMorning(readOpens(), savedMorning.time, { dismissed: readHint() }) : null)
  }, [push, savedMorning?.on, savedMorning?.time])

  const run = async (fn) => {
    setBusy(true); setMsg(null)
    try { await fn() } catch { setMsg({ ok: false, text: t('pushError') }) } finally { setBusy(false) }
  }
  const post = async (sub, items = list) => {
    await postSubscription(sub, { list: items, quiet, locale })
    claimForToday() // Today now owns the set: turning the sign reminder off keeps these
    actions.setReminders(items)
    actions.setNotify({ quiet })
    if (quiet.on) track('quiet_on')
  }
  const enable = () => run(async () => {
    const { permission, sub } = await requestSubscription()
    track('push_perm', permission === 'default' ? 'dismissed' : permission)
    if (!sub) { setPush(permission === 'denied' ? 'denied' : 'off'); return }
    await post(sub)
    updateAsk((a) => ({ ...a, done: true }))
    setPush('on'); setMsg({ ok: true, text: t('pushOn') }); haptic()
    track('push_on')
  })
  const applyHint = () => run(async () => {
    const sub = await (await pushRegistration()).pushManager.getSubscription()
    if (!sub) { setPush('off'); return }
    // Only the morning time changes; other unsaved edits in the list stay as they were saved.
    const items = withDefaults(state.reminders).map((r) => (r.id === 'morning' ? { ...r, time: hint } : r))
    await post(sub, items)
    setList((l) => l.map((r) => (r.id === 'morning' ? { ...r, time: hint } : r)))
    setMsg({ ok: true, text: askT('hintMoved', { time: clockLabel(locale, hint) }) })
    setHint(null)
  })
  const keepTime = () => { writeHint(hint); setHint(null) }
  const pause = (until) => run(async () => {
    const sub = await (await pushRegistration()).pushManager.getSubscription()
    if (!sub) { setPush('off'); return }
    const res = await fetch('/api/push/pause', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ endpoint: sub.endpoint, until: until ? until.toISOString() : null }) })
    if (res.status === 404) { await post(sub); throw new Error('resubscribed') }
    if (!res.ok) throw new Error(`pause ${res.status}`)
    actions.setNotify({ pausedUntil: until ? until.toISOString() : null })
    if (until) track('pause')
    setMsg({ ok: true, text: until ? t('pausedUntil', { time: fmtTime(until) }) : t('resumed') })
  })
  const save = () => run(async () => {
    const sub = await (await pushRegistration()).pushManager.getSubscription()
    if (!sub) { setPush('off'); return }
    await post(sub); setMsg({ ok: true, text: t('pushSaved') })
  })
  const test = () => run(async () => {
    const sub = await (await pushRegistration()).pushManager.getSubscription()
    if (!sub) { setPush('off'); return }
    const res = await fetch('/api/push/test', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ endpoint: sub.endpoint }) })
    if (res.status === 404 || res.status === 410) { await post(sub); throw new Error('resubscribed') }
    if (!res.ok && res.status !== 429) throw new Error(`test ${res.status}`)
    setMsg({ ok: true, text: t('pushTestSent') })
  })
  const disable = () => run(async () => {
    const sub = await (await pushRegistration()).pushManager.getSubscription()
    if (sub) {
      await fetch('/api/push/subscribe', { method: 'DELETE', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ endpoint: sub.endpoint }) })
      await sub.unsubscribe()
    }
    writeSignPush(null) // the sign reminder went with the subscription
    setPush('off'); setMsg(null)
    track('push_off')
  })

  const download = () => {
    actions.setReminders(list)
    const chosen = list.filter((r) => r.on && !r.pushOnly).map((r) => ({ ...r, title: remT(`${r.id}.title`), body: remT(`${r.id}.body`) }))
    const ics = buildIcs(chosen, { url: absoluteUrl(locale, '/today') })
    const url = URL.createObjectURL(new Blob([ics], { type: 'text/calendar;charset=utf-8' }))
    const a = Object.assign(document.createElement('a'), { href: url, download: 'zodiacsign-reminders.ics' })
    document.body.appendChild(a); a.click(); a.remove()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
    setSaved(true)
    announce(t('remindersSaved'))
  }
  const pushAvailable = push === 'on' || push === 'off'

  return (
    <section className="col-12" id="reminders" aria-labelledby="rem-title">
      <div className="glass p-3 p-md-4">
        <div className="d-flex align-items-center gap-3 mb-3">
          <Icon3D name="bell" size={48} />
          <div>
            <h2 id="rem-title" className="app-section-title m-0">{t('remindersTitle')}</h2>
            <span className="muted small">{pushAvailable ? t('pushText') : t('remindersText')}</span>
          </div>
        </div>
        <ul className="list-unstyled row g-2 mb-3">
          {list.map((r) => (
            <li key={r.id} className="col-md-6 col-xl-4">
              <div className={`task reminder-row ${r.on ? 'done' : ''}`}>
                {/* Switch and title are one label row, so the whole row toggles. */}
                <label htmlFor={`rem-${r.id}`} className="form-check form-switch reminder-switch m-0">
                  <input type="checkbox" role="switch" className="form-check-input" id={`rem-${r.id}`} checked={r.on} onChange={(e) => update(r.id, { on: e.target.checked })} />
                  <span className="task-body small">
                    <span className="d-block">{remT(`${r.id}.title`)}</span>
                    {r.weekly && <span className="d-block muted" style={{ fontSize: 'var(--fs-footnote)' }}>{t(r.weekly === 'mon' ? 'mondays' : 'sundays')}</span>}
                    {r.on && pushAvailable && inQuiet(r.time, quiet) && <span className="d-block muted" style={{ fontSize: 'var(--fs-footnote)' }}><i className="fas fa-moon me-1" aria-hidden="true" />{t('mutedByQuiet')}</span>}
                  </span>
                </label>
                <input type="time" className="form-control reminder-time" value={r.time} aria-label={remT(`${r.id}.title`)} onChange={(e) => update(r.id, { time: e.target.value })} />
              </div>
            </li>
          ))}
        </ul>

        {pushAvailable && (
          <div className="quiet-row d-flex flex-wrap align-items-center gap-2 mb-3">
            <label className="form-check form-switch reminder-switch m-0" htmlFor="quiet-on">
              <input className="form-check-input" type="checkbox" role="switch" id="quiet-on" checked={quiet.on} onChange={(e) => setQuiet((q) => ({ ...q, on: e.target.checked }))} />
              <span className="small"><i className="fas fa-moon me-1" aria-hidden="true" />{t('quietHours')}</span>
            </label>
            <label className="small muted" htmlFor="quiet-start">{t('quietFrom')}</label>
            <input id="quiet-start" type="time" className="form-control reminder-time" value={quiet.start} disabled={!quiet.on} onChange={(e) => setQuiet((q) => ({ ...q, start: e.target.value || q.start }))} />
            <label className="small muted" htmlFor="quiet-end">{t('quietTo')}</label>
            <input id="quiet-end" type="time" className="form-control reminder-time" value={quiet.end} disabled={!quiet.on} onChange={(e) => setQuiet((q) => ({ ...q, end: e.target.value || q.end }))} />
          </div>
        )}

        {hint && (
          <div className="tip mb-3" role="note">
            <i className="fas fa-clock mt-1" aria-hidden="true" style={{ color: 'var(--color-gold)' }} />
            <div className="flex-grow-1">
              <p className="small mb-2">{askT('hintText', { usual: clockLabel(locale, hint) })}</p>
              <div className="d-flex flex-wrap gap-2">
                <button type="button" className="btn btn-outline-cosmic hint-btn" onClick={applyHint} disabled={busy}>{askT('hintApply', { time: clockLabel(locale, hint) })}</button>
                <button type="button" className="btn btn-link text-reset hint-btn" onClick={keepTime}>{askT('hintKeep', { time: clockLabel(locale, savedMorning.time) })}</button>
              </div>
            </div>
          </div>
        )}

        {/* Push notifications */}
        <div className="push-panel mb-3">
          {push === 'off' && (
            <button type="button" className="btn btn-gold px-4" style={{ color: '#1a0533' }} onClick={enable} disabled={busy || !list.some((r) => r.on)}>
              <i className="fas fa-bell me-2" aria-hidden="true" />{busy ? t('pushWorking') : t('pushEnable')}
            </button>
          )}
          {push === 'on' && (
            <div className="d-flex flex-wrap gap-2 align-items-center">
              <span className="push-on small"><i className="fas fa-circle-check me-1" aria-hidden="true" />{t('pushOn')}</span>
              <button type="button" className="btn btn-sm btn-cosmic" onClick={save} disabled={busy}>{t('pushSave')}</button>
              <button type="button" className="btn btn-sm btn-outline-cosmic" onClick={test} disabled={busy}>{t('pushTest')}</button>
              {pausedUntil
                ? <button type="button" className="btn btn-sm btn-outline-cosmic" onClick={() => pause(null)} disabled={busy}><i className="fas fa-play me-1" aria-hidden="true" />{t('resume')}</button>
                : <button type="button" className="btn btn-sm btn-outline-cosmic" onClick={() => pause(tomorrowMorning(quiet.on ? quiet.end : '07:00'))} disabled={busy}><i className="fas fa-pause me-1" aria-hidden="true" />{t('pauseToday')}</button>}
              <button type="button" className="btn btn-sm btn-outline-secondary" onClick={disable} disabled={busy}>{t('pushDisable')}</button>
            </div>
          )}
          {push === 'on' && pausedUntil && !msg && <p className="small mt-2 mb-0 muted">{t('pausedUntil', { time: fmtTime(pausedUntil) })}</p>}
          {push === 'denied' && <p className="small mb-0 text-warning">{t('pushDenied')}</p>}
          {push === 'ios' && <p className="small mb-0 muted">{t('pushIos')}</p>}
          {push === 'unsupported' && VAPID_PUBLIC_KEY && <p className="small mb-0 muted">{t('pushUnsupported')}</p>}
          {msg && <p className="small mt-2 mb-0" style={{ color: msg.ok ? '#86efac' : '#fca5a5' }}>{msg.text}</p>}
          {pushAvailable && <p className="muted mt-2 mb-0" style={{ fontSize: '0.75rem' }}>{t('pushPrivacy')}</p>}
        </div>

        <div className="d-flex flex-wrap align-items-center gap-2">
          {pushAvailable && <span className="muted small">{t('pushCalendarAlt')}</span>}
          <button type="button" className={`btn ${pushAvailable ? 'btn-sm btn-outline-cosmic' : 'btn-cosmic px-4'}`} onClick={download} disabled={!list.some((r) => r.on)}>
            <i className="fas fa-calendar-plus me-2" aria-hidden="true" />{t('addToCalendar')}
          </button>
        </div>
        {saved && <p className="small mt-2 mb-0" style={{ color: '#86efac' }}>{t('remindersSaved')}</p>}
      </div>
    </section>
  )
}
