'use client'
// Keeps an on-device "status snapshot" for the service worker, so notifications
// can say "today's lucky colour is green" or "your 6-day streak is at risk"
// without any personal data leaving the phone. Also applies "Done ✓" taps made
// from notifications: queued by this address's service worker, or, from an old address's
// notification after the move (docs/MOVE.md), passed in the #zs-done= fragment.
import { useEffect, useState } from 'react'
import { useTranslations, useLocale } from 'next-intl'
import { useWellness, actions } from '@/lib/wellness/store'
import { dayKey, addDays, targetsFor, evaluateDay, memberStats, familyStreakDays, TASKS, weekRecap, weekKey } from '@/lib/wellness/engine'
import { personalNumbers, WEEKDAY_COLORS } from '@/lib/cosmic/data'
import { memberSign } from '@/lib/zodiacLogic'

export const STATUS_KEY = '/__zs/status.json'
export const OPS_KEY = '/__zs/ops.json'
// "#zs-done=<task>.<memberId>.<YYYY-MM-DD>" (worker/index.js doneUrl): a check task, a profile on
// this phone, today or yesterday. Anything else is ignored; the fragment is removed either way.
const DONE_RE = /(?:^#|&)zs-done=([a-z_]{1,24})\.([A-Za-z0-9_-]{1,16})\.(\d{4}-\d{2}-\d{2})(?:&|$)/
const CACHE = 'zs-app'
const COUNT_BADGE = { horoscope: ['cosmic_7', 7], panchang: ['panchang_7', 7], color: ['color_7', 7], mantra: ['mantra_21', 21], mood: ['mood_7', 7], intention: ['intention_7', 7], do: ['do_7', 7] }
const dowOf = (key) => { const [y, m, d] = key.split('-').map(Number); return new Date(y, m - 1, d).getDay() }

async function readCache(key) {
  try { const r = await (await caches.open(CACHE)).match(key); return r ? r.json() : null } catch { return null }
}
async function writeCache(key, value) {
  try { await (await caches.open(CACHE)).put(key, new Response(JSON.stringify(value), { headers: { 'content-type': 'application/json' } })) } catch { /* no Cache API */ }
}

/** The personalised morning notification line (also previewed by the soft ask on Today). */
export function morningLine({ s, c, member, signName = '', key, streak = 0 }) {
  const number = personalNumbers(member.dob, key)?.day
  const luck = number ? ` ${s('luckLine', { color: c(`colors.${WEEKDAY_COLORS[dowOf(key)][0]}`), number })}` : ''
  return `${streak > 0 ? s('morningStreak', { next: streak, name: member.name, sign: signName }) : s('morning', { name: member.name, sign: signName })}${luck}`
}

// The device owner gets the notifications: their own profile, else the active one.
export function ownerOf(state) {
  return state.members.find((m) => m.relation === 'self') || state.members.find((m) => m.id === state.activeId) || state.members[0]
}

export default function StatusSync() {
  const state = useWellness()
  // 'status' is built for this component by i18n/clientNamespaces.js statusMessages():
  // the few strings the lines use, not the whole smart, cosmic, tasks and badges namespaces.
  const st = useTranslations('status')
  const s = (key, values) => st(`smart.${key}`, values)
  const c = (key, values) => st(key, values) // colors.<key>, mantra.<planet>
  const locale = useLocale()
  const owner = state?.members?.length ? ownerOf(state) : null
  // The birth chart only changes when birth details do; the astronomy code loads on demand.
  const [profile, setProfile] = useState(null)
  useEffect(() => {
    if (!owner?.dob) { setProfile(null); return }
    let live = true
    const id = setTimeout(() => import('@/lib/cosmic').then((C) => { if (live) setProfile(C.cosmicProfile(owner)) }), 1500)
    return () => { live = false; clearTimeout(id) }
  }, [owner?.dob, owner?.birthTime, owner?.birthCity, owner?.system]) // eslint-disable-line react-hooks/exhaustive-deps

  // 1. Apply "Done ✓" taps queued by the service worker while the app was closed.
  useEffect(() => {
    if (!state || typeof caches === 'undefined') return
    readCache(OPS_KEY).then(async (ops) => {
      if (!ops?.length) return
      await writeCache(OPS_KEY, [])
      for (const op of ops) if (op.set && TASKS[op.task]?.kind === 'check') actions.log(op.memberId, op.task, true, op.date)
    })
  }, [state === null]) // eslint-disable-line react-hooks/exhaustive-deps

  // 1b. A "Done ✓" tap on an old address's notification after the move (worker/index.js).
  useEffect(() => {
    if (!state) return
    const m = window.location.hash.match(DONE_RE)
    if (!/zs-done=/.test(window.location.hash)) return
    window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search)
    if (!m) return
    const [, task, memberId, date] = m
    const today = dayKey()
    if (TASKS[task]?.kind === 'check' && state.members.some((x) => x.id === memberId) && (date === today || date === addDays(today, -1))) actions.log(memberId, task, true, date)
  }, [state === null]) // eslint-disable-line react-hooks/exhaustive-deps

  // 1c. After a move: the old address's reminders are stopped once reminders are on here; a stop
  // that failed is retried (lib/move/stopOld.js, loaded only while one is pending).
  useEffect(() => {
    let raw = null
    try { raw = window.localStorage.getItem('zs.move') } catch { /* storage blocked */ }
    if (raw && raw.includes('"endpoint"') && raw.includes('"reminders":"on"')) import('@/lib/move/stopOld').then((x) => x.stopOld()).catch(() => {})
  }, [])

  // 2. Write today's personalised lines whenever progress changes.
  useEffect(() => {
    if (!state || !owner || typeof caches === 'undefined') return
    const m = owner
    const today = dayKey()
    const tomorrowKey = addDays(today, 1)
    const logs = state.logs[m.id] || {}
    const day = logs[today] || {}
    const targets = day._t || targetsFor(m, state.plans[m.id], logs, today)
    const ev = evaluateDay(day, targets)
    const stats = memberStats(m, state, today, familyStreakDays(state, today))
    const sign = memberSign(m, locale)
    const luckLine = (key) => {
      const number = personalNumbers(m.dob, key)?.day
      return number ? ` ${s('luckLine', { color: c(`colors.${WEEKDAY_COLORS[dowOf(key)][0]}`), number })}` : ''
    }
    const mantra = profile ? c(`mantra.${profile.remedy.planet}`) : ''
    const streakNext = stats.streak + (ev.streakDay ? 0 : 1)

    // Badge closest to unlocking.
    let near = null
    for (const [task, [badge, need]] of Object.entries(COUNT_BADGE)) {
      if (!(task in targets) || stats.badges[badge]) continue
      const remaining = need - (stats.counts?.[task] || 0)
      if (remaining > 0 && (!near || remaining < near.left)) near = { left: remaining, badge: st(`badges.${badge}.name`) }
    }
    const nearLine = near && near.left <= 3 ? ` ${s('badgeNear', near)}` : ''

    // Family progress for the evening check.
    let fam = ''
    if (state.members.length > 1) {
      let done = 0, total = 0
      for (const fm of state.members) {
        const fl = state.logs[fm.id] || {}
        const fe = evaluateDay(fl[today], fl[today]?._t || targetsFor(fm, state.plans[fm.id], fl, today))
        done += fe.done; total += fe.total
      }
      fam = ` ${s('familyLine', { done, total })}`
    }

    const morningFor = (key, streak) => morningLine({ s, c, member: m, signName: sign?.name || '', key, streak })
    const lines = {
      morning: morningFor(today, stats.streak > 0 ? streakNext : 0),
      mantra: 'mantra' in targets ? (day.mantra ? s('mantraDone') : s('mantraLine', { mantra })) : null,
      log: (ev.perfect ? s('logPerfect')
        : stats.streak > 0 && !ev.streakDay ? s('logRisk', { streak: stats.streak, left: Math.max(1, Math.min(3, ev.total) - ev.done) })
        : s('logProgress', { done: ev.done, total: ev.total })) + ('mood' in targets && day.mood == null ? ` ${s('moodAsk')}` : '') + fam + nearLine,
      week: s('weekLine', { name: m.name }),
    }
    // Sunday recap: this week's numbers (the reminder fires on Sundays).
    const wk = weekRecap(m, state, weekKey(today), stats)
    lines.recap = wk.tasksDone ? s('recapLine', { active: wk.activeDays, perfect: wk.perfectDays, xp: wk.xp }) : s('recapEmpty')

    // If the app isn't opened tomorrow, these keep the messages accurate.
    const tomorrow = {
      morning: ev.streakDay && stats.streak > 0 ? `${s('riskTomorrowMorning', { streak: stats.streak, name: m.name })}${luckLine(tomorrowKey)}` : morningFor(tomorrowKey, 0),
      mantra: 'mantra' in targets ? s('mantraLine', { mantra }) : null,
      ...(ev.streakDay && stats.streak > 0 ? { log: s('riskTomorrowLog', { streak: stats.streak }) } : {}),
    }

    writeCache(STATUS_KEY, {
      date: today, tomorrowDate: tomorrowKey, memberId: m.id, lines, tomorrow,
      actions: { mantra: 'mantra' in targets && !day.mantra ? { task: 'mantra', title: s('actionDone') } : null },
      labels: { logged: s('logged'), loggedBody: st('mantraTask') },
    })
  }, [state, locale, profile]) // eslint-disable-line react-hooks/exhaustive-deps

  return null
}
