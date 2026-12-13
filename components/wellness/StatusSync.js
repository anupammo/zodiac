'use client'
// Keeps an on-device "status snapshot" for the service worker, so notifications
// can say "3 glasses to go" or "your 6-day streak is at risk" without any
// health data leaving the phone. Also applies "+1" taps made from notifications.
import { useEffect } from 'react'
import { useTranslations, useLocale } from 'next-intl'
import { useWellness, actions } from '@/lib/wellness/store'
import { dayKey, addDays, targetsFor, evaluateDay, memberStats, familyStreakDays, BADGES, TASKS, weekRecap, weekKey } from '@/lib/wellness/engine'
import { memberSign } from './shared'
import { seasonFor, foodKeyFor } from '@/lib/wellness/regional'

export const STATUS_KEY = '/__zs/status.json'
export const OPS_KEY = '/__zs/ops.json'
const CACHE = 'zs-app'
const ORDER = ['horoscope', 'water', 'veggies', 'steps', 'active', 'mindful', 'stretch', 'balance', 'screenfree', 'sleep']
const COUNT_BADGE = { water: 'hydration_7', sleep: 'sleep_7', mindful: 'mindful_7', veggies: 'veggies_7', horoscope: 'cosmic_7' }

async function readCache(key) {
  try { const r = await (await caches.open(CACHE)).match(key); return r ? r.json() : null } catch { return null }
}
async function writeCache(key, value) {
  try { await (await caches.open(CACHE)).put(key, new Response(JSON.stringify(value), { headers: { 'content-type': 'application/json' } })) } catch { /* no Cache API */ }
}

// The device owner gets the notifications: their own profile, else the active one.
function ownerOf(state) {
  return state.members.find((m) => m.relation === 'self') || state.members.find((m) => m.id === state.activeId) || state.members[0]
}

export default function StatusSync() {
  const state = useWellness()
  const s = useTranslations('smart')
  const tasksT = useTranslations('tasks')
  const badgesT = useTranslations('badges')
  const reg = useTranslations('regional')
  const locale = useLocale()

  // 1. Apply "+1" taps queued by the service worker while the app was closed.
  useEffect(() => {
    if (!state || typeof caches === 'undefined') return
    readCache(OPS_KEY).then(async (ops) => {
      if (!ops?.length) return
      await writeCache(OPS_KEY, [])
      for (const op of ops) {
        const logs = state.logs[op.memberId] || {}
        const cur = logs[op.date]?.[op.task]
        if (TASKS[op.task]?.kind === 'count') actions.log(op.memberId, op.task, (typeof cur === 'number' ? cur : 0) + op.delta, op.date)
      }
    })
  }, [state === null]) // eslint-disable-line react-hooks/exhaustive-deps

  // 2. Write today's personalised lines whenever progress changes.
  useEffect(() => {
    if (!state || !state.members.length || typeof caches === 'undefined') return
    const m = ownerOf(state)
    const today = dayKey()
    const logs = state.logs[m.id] || {}
    const day = logs[today] || {}
    const targets = day._t || targetsFor(m, state.plans[m.id], logs, today)
    const ev = evaluateDay(day, targets)
    const stats = memberStats(m, state, today, familyStreakDays(state, today))
    const sign = memberSign(m, locale)
    const left = (id) => Math.max(0, Math.ceil((targets[id] || 0) - (day[id] || 0)))
    const nextId = ORDER.find((id) => id in targets && !ev.doneIds.includes(id) && id !== 'water')
    const next = nextId ? tasksT(`${nextId}.name`) : s('moveDone')
    const streakNext = stats.streak + (ev.streakDay ? 0 : 1)

    // Badge closest to unlocking (7-day count badges).
    let near = null
    for (const [task, badge] of Object.entries(COUNT_BADGE)) {
      if (!(task in targets) || stats.badges[badge]) continue
      const remaining = 7 - (stats.counts?.[task] || 0)
      if (remaining > 0 && (!near || remaining < near.left)) near = { left: remaining, badge: badgesT(`${badge}.name`) }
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

    const moveLine = 'steps' in targets
      ? (ev.doneIds.includes('steps') ? s('moveDone') : s('stepsLeft', { left: left('steps') }))
      : 'active' in targets ? (ev.doneIds.includes('active') ? s('moveDone') : s('activeLeft', { left: left('active') })) : null
    const waterLine = 'water' in targets ? (ev.doneIds.includes('water') ? s('waterDone', { next }) : s('waterLeft', { left: left('water'), name: m.name })) : null
    const season = seasonFor(m)
    const food = foodKeyFor(m)
    const foodLine = food ? ` ${reg('foodLine', { idea: reg(`food.${food}`) })}` : ''
    const heatLine = season === 'heat' ? ` ${reg('heatHint')}` : ''
    const lines = {
      morning: (stats.streak > 0 ? s('morningStreak', { next: streakNext, name: m.name, sign: sign?.name || '' }) : s('morning', { name: m.name, sign: sign?.name || '' })),
      water: waterLine && waterLine + (ev.doneIds.includes('water') ? '' : heatLine),
      water2: waterLine && waterLine + (ev.doneIds.includes('water') ? '' : heatLine),
      meal: 'veggies' in targets ? (ev.doneIds.includes('veggies') ? s('mealDone') : s('mealLeft', { left: left('veggies') }) + foodLine) : null,
      move: moveLine,
      log: (ev.perfect ? s('logPerfect')
        : stats.streak > 0 && !ev.streakDay ? s('logRisk', { streak: stats.streak, left: Math.max(1, Math.min(3, ev.total) - ev.done) })
        : s('logProgress', { done: ev.done, total: ev.total })) + fam + nearLine,
    }
    // Sunday recap: this week's numbers (the reminder fires on Sundays).
    const wk = weekRecap(m, state, weekKey(today), stats)
    lines.recap = wk.tasksDone ? s('recapLine', { active: wk.activeDays, perfect: wk.perfectDays, xp: wk.xp }) : s('recapEmpty')

    // If the app isn't opened tomorrow, these keep the streak message accurate.
    const tomorrow = ev.streakDay && stats.streak > 0 ? {
      morning: s('riskTomorrowMorning', { streak: stats.streak, name: m.name }),
      log: s('riskTomorrowLog', { streak: stats.streak }),
    } : null

    writeCache(STATUS_KEY, {
      date: today, tomorrowDate: addDays(today, 1), memberId: m.id, lines, tomorrow,
      actions: { water: 'water' in targets ? s('actionWater') : null, veggies: 'veggies' in targets ? s('actionVeggies') : null },
      progress: { water: { v: day.water || 0, t: targets.water || 0 }, veggies: { v: day.veggies || 0, t: targets.veggies || 0 } },
      labels: { logged: s('logged'), loggedBody: s('loggedBody') },
    })
  }, [state, locale]) // eslint-disable-line react-hooks/exhaustive-deps

  return null
}
