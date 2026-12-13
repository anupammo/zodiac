// Wellness engine: pure functions, no storage or UI.
// Daily targets follow public guidance (WHO physical-activity and fruit/veg
// guidelines, AASM/CDC sleep ranges by age, NHS fluid advice). XP, levels,
// streaks, badges and plan stages are all DERIVED from the day logs, so they
// can never drift or be double-awarded.

export const XP_PER_TASK = 10
export const XP_PERFECT_DAY = 30
export const XP_PER_BADGE = 50
export const STREAK_MIN_TASKS = 3
export const FREEZES_PER_WEEK = 1

// ── Age groups and targets ──────────────────────────────────────────────────
export function ageOn(dob, date = new Date()) {
  if (!dob) return null
  const [y, m, d] = dob.split('-').map(Number)
  let age = date.getFullYear() - y
  if (date.getMonth() + 1 < m || (date.getMonth() + 1 === m && date.getDate() < d)) age--
  return age
}

export function ageGroup(age) {
  if (age == null || age < 1) return 'infant'
  if (age <= 2) return 'toddler'
  if (age <= 5) return 'preschool'
  if (age <= 12) return 'child'
  if (age <= 17) return 'teen'
  if (age <= 64) return 'adult'
  return 'senior'
}

// Recommended sleep (hours per 24h) — AASM / CDC.
export const SLEEP_RANGE = {
  toddler: [11, 14], preschool: [10, 13], child: [9, 12], teen: [8, 10], adult: [7, 9], senior: [7, 8],
}

// Task catalogue. kind 'count' has a numeric target; 'check' is done/not done.
// `step` is the +/- increment in the UI; `ring` groups tasks into the 3 rings.
export const TASKS = {
  water:      { icon: 'water',   kind: 'count', step: 1,    ring: 'hydrate' },
  steps:      { icon: 'steps',   kind: 'count', step: 1000, ring: 'move' },
  active:     { icon: 'run',     kind: 'count', step: 15,   ring: 'move' },
  sleep:      { icon: 'sleep',   kind: 'count', step: 0.5,  ring: 'rest' },
  veggies:    { icon: 'apple',   kind: 'count', step: 1,    ring: 'hydrate' },
  mindful:    { icon: 'lotus',   kind: 'count', step: 5,    ring: 'rest' },
  stretch:    { icon: 'stretch', kind: 'check',             ring: 'move' },
  balance:    { icon: 'stretch', kind: 'check',             ring: 'move' },
  screenfree: { icon: 'screen',  kind: 'check',             ring: 'rest' },
  horoscope:  { icon: 'star',    kind: 'check',             ring: null },
}

const STEPS_BY_ACTIVITY = { low: 5000, moderate: 7500, high: 10000 }

// Which tasks apply to a member, with today's base target for each.
export function baseTargets(member, date = new Date()) {
  const g = ageGroup(ageOn(member.dob, date))
  const t = { horoscope: true }
  if (g === 'infant') return t
  const young = g === 'toddler' || g === 'preschool'
  t.water = young ? 5 : g === 'child' ? 6 : 8
  t.veggies = 5
  t.sleep = SLEEP_RANGE[g][0]
  if (young) t.active = 180                       // WHO: 180 min of any activity, ages 1–4
  else if (g === 'child' || g === 'teen') t.active = 60  // WHO: 60 min/day moderate-to-vigorous, 5–17
  else t.steps = STEPS_BY_ACTIVITY[member.activity] || STEPS_BY_ACTIVITY.moderate
  if (!young) t.mindful = g === 'child' ? 5 : 10
  if (g === 'adult') t.stretch = true
  if (g === 'senior') t.balance = true            // WHO: balance training for 65+
  if (g === 'child' || g === 'teen') t.screenfree = true
  // Members can switch individual tasks off.
  for (const id of member.hidden || []) delete t[id]
  return t
}

// ── Plans (step-by-step milestones) ─────────────────────────────────────────
// Each stage is passed after HITS_PER_STAGE days at or above its target.
export const HITS_PER_STAGE = 5
export function planDefs(member) {
  const g = ageGroup(ageOn(member.dob))
  const sleepT = SLEEP_RANGE[g]?.[0] ?? 8
  return {
    stepUp:  { task: 'steps',   stages: [4000, 5000, 6000, 7000, 8000, 10000], for: ['adult', 'senior'] },
    activeKid: { task: 'active', stages: [30, 45, 60], for: ['child', 'teen'] },
    hydrate: { task: 'water',   stages: g === 'adult' || g === 'senior' || g === 'teen' ? [4, 6, 8] : [3, 4, 6], for: ['child', 'teen', 'adult', 'senior'] },
    calm:    { task: 'mindful', stages: [3, 5, 10], for: ['teen', 'adult', 'senior'] },
    sleepWell: { task: 'sleep', stages: [sleepT - 1, sleepT - 0.5, sleepT], for: ['child', 'teen', 'adult', 'senior'] },
  }
}

export function availablePlans(member) {
  const g = ageGroup(ageOn(member.dob))
  return Object.entries(planDefs(member)).filter(([, p]) => p.for.includes(g)).map(([id]) => id)
}

// ── Dates ───────────────────────────────────────────────────────────────────
export function dayKey(date = new Date()) {
  const p = (n) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${p(date.getMonth() + 1)}-${p(date.getDate())}`
}
// Monday of the week containing `key` (weeks run Monday–Sunday).
export function weekKey(key) {
  const [y, m, d] = key.split('-').map(Number)
  const dow = (new Date(y, m - 1, d).getDay() + 6) % 7
  return dayKey(new Date(y, m - 1, d - dow))
}
export function addDays(key, n) {
  const [y, m, d] = key.split('-').map(Number)
  return dayKey(new Date(y, m - 1, d + n))
}

// Walk the plan from its start day; returns current stage index (stages.length = finished).
export function planProgress(member, plan, logs, today = dayKey()) {
  if (!plan) return null
  const def = planDefs(member)[plan.id]
  if (!def) return null
  let stage = 0, hits = 0, completedOn = null
  const stageDone = []
  for (let k = plan.start; k <= today && stage < def.stages.length; k = addDays(k, 1)) {
    const v = logs?.[k]?.[def.task]
    if (typeof v === 'number' && v >= def.stages[stage]) {
      hits++
      if (hits >= HITS_PER_STAGE) { stageDone.push(k); stage++; hits = 0; if (stage === def.stages.length) completedOn = k }
    }
  }
  return { id: plan.id, task: def.task, stages: def.stages, stage, hits, need: HITS_PER_STAGE, stageDone, completedOn,
    target: stage < def.stages.length ? def.stages[stage] : def.stages.at(-1) }
}

// Targets for a member on a given day: base targets, with the active plan's stage overriding its task.
export function targetsFor(member, plan, logs, key = dayKey()) {
  const [y, m, d] = key.split('-').map(Number)
  const t = baseTargets(member, new Date(y, m - 1, d))
  const pp = plan && plan.start <= key ? planProgress(member, plan, logs, addDays(key, -1)) : null
  if (pp && pp.task in t && pp.stage < pp.stages.length) t[pp.task] = pp.target
  return t
}

// ── Day evaluation ──────────────────────────────────────────────────────────
export function isDone(taskId, value, target) {
  if (TASKS[taskId]?.kind === 'check') return value === true
  return typeof value === 'number' && value >= target
}

export function evaluateDay(day, targets) {
  const ids = Object.keys(targets)
  const done = ids.filter((id) => isDone(id, day?.[id], targets[id]))
  return { total: ids.length, done: done.length, doneIds: done,
    perfect: ids.length > 0 && done.length === ids.length,
    streakDay: done.length >= Math.min(STREAK_MIN_TASKS, ids.length) && done.length > 0 }
}

// Ring fill 0..1 for move / hydrate / rest.
export function rings(day, targets) {
  const out = {}
  for (const ring of ['move', 'hydrate', 'rest']) {
    const ids = Object.keys(targets).filter((id) => TASKS[id]?.ring === ring)
    if (!ids.length) { out[ring] = null; continue }
    const parts = ids.map((id) => TASKS[id].kind === 'check' ? (day?.[id] ? 1 : 0) : Math.min(1, (day?.[id] || 0) / targets[id]))
    out[ring] = parts.reduce((a, b) => a + b, 0) / ids.length
  }
  return out
}

// ── Member stats: XP, level, streaks, badges ────────────────────────────────
export const BADGES = {
  first_step:   { icon: 'spark',  tier: 'bronze' },
  streak_3:     { icon: 'flame',  tier: 'bronze' },
  streak_7:     { icon: 'flame',  tier: 'silver' },
  streak_30:    { icon: 'flame',  tier: 'gold' },
  streak_100:   { icon: 'flame',  tier: 'gold' },
  streak_365:   { icon: 'crown',  tier: 'gold' },
  perfect_day:  { icon: 'trophy', tier: 'bronze' },
  perfect_7:    { icon: 'trophy', tier: 'gold' },
  hydration_7:  { icon: 'water',  tier: 'silver' },
  steps_10k:    { icon: 'steps',  tier: 'silver' },
  sleep_7:      { icon: 'sleep',  tier: 'silver' },
  mindful_7:    { icon: 'lotus',  tier: 'silver' },
  veggies_7:    { icon: 'apple',  tier: 'silver' },
  early_bird:   { icon: 'sun',    tier: 'bronze' },
  cosmic_7:     { icon: 'star',   tier: 'silver' },
  family_team:  { icon: 'family', tier: 'gold' },
  plan_stage:   { icon: 'medal',  tier: 'silver' },
  plan_done:    { icon: 'crown',  tier: 'gold' },
  level_5:      { icon: 'rocket', tier: 'silver' },
  level_10:     { icon: 'rocket', tier: 'gold' },
  ambassador_1: { icon: 'family', tier: 'bronze' },
  ambassador_3: { icon: 'family', tier: 'silver' },
  ambassador_10: { icon: 'crown', tier: 'gold' },
}

// Streak lengths that get their own celebration and share card.
export const STREAK_MILESTONES = [7, 30, 100, 365]
export const AMBASSADOR_TIERS = [1, 3, 10]

// The device owner: their own profile, else the first one added.
export function ownerId(state) {
  const ms = state.members || []
  return (ms.find((m) => m.relation === 'self') || ms[0])?.id || null
}

export const levelForXp = (xp) => Math.floor((1 + Math.sqrt(1 + (8 * xp) / 100)) / 2)
export const xpForLevel = (n) => 50 * n * (n - 1)
export function rankFor(level) {
  if (level >= 20) return 'galaxy'
  if (level >= 15) return 'nebula'
  if (level >= 10) return 'star'
  if (level >= 7) return 'planet'
  if (level >= 5) return 'moon'
  if (level >= 3) return 'comet'
  return 'stardust'
}

/**
 * Everything the UI needs about one member, derived from their logs.
 * `familyStreakDays` is a Set of day keys on which every family member had a streak day.
 */
export function memberStats(member, state, today = dayKey(), familyStreakDays = new Set()) {
  const logs = state.logs?.[member.id] || {}
  const plan = state.plans?.[member.id] || null
  const keys = Object.keys(logs).filter((k) => k <= today).sort()
  const badges = {}
  const earn = (id, on) => { if (!badges[id] && on) badges[id] = on }
  let xp = 0, perfectCount = 0
  const counts = { water: 0, sleep: 0, mindful: 0, veggies: 0, horoscope: 0 }
  const dayInfo = {}

  for (const k of keys) {
    const day = logs[k]
    const targets = day._t || targetsFor(member, plan, logs, k)
    const ev = evaluateDay(day, targets)
    dayInfo[k] = ev
    xp += ev.done * XP_PER_TASK + (ev.perfect ? XP_PERFECT_DAY : 0)
    if (ev.done > 0) earn('first_step', k)
    if (ev.perfect) { perfectCount++; earn('perfect_day', k); if (perfectCount >= 7) earn('perfect_7', k) }
    for (const id of Object.keys(counts)) {
      if (id in targets && isDone(id, day[id], targets[id])) {
        counts[id]++
        if (counts[id] >= 7) earn({ water: 'hydration_7', sleep: 'sleep_7', mindful: 'mindful_7', veggies: 'veggies_7', horoscope: 'cosmic_7' }[id], k)
      }
    }
    if ((day.steps || 0) >= 10000) earn('steps_10k', k)
    if (day._first && Number(day._first.slice(11, 13)) < 9) earn('early_bird', k)
    if (familyStreakDays.has(k)) earn('family_team', k)
  }
  // Streaks walk every calendar day. One missed day per week is covered by an
  // automatic streak freeze (no XP for it); today never breaks a streak while in progress.
  const frozenDays = []
  const usedWeeks = {}
  let run = 0, longest = 0
  if (keys.length) {
    for (let k = keys[0]; k <= today; k = addDays(k, 1)) {
      if (dayInfo[k]?.streakDay) {
        run++
        longest = Math.max(longest, run)
        if (run >= 3) earn('streak_3', k)
        if (run >= 7) earn('streak_7', k)
        if (run >= 30) earn('streak_30', k)
        if (run >= 100) earn('streak_100', k)
        if (run >= 365) earn('streak_365', k)
      } else if (k === today) {
        // still in progress
      } else if (run > 0 && (usedWeeks[weekKey(k)] || 0) < FREEZES_PER_WEEK) {
        usedWeeks[weekKey(k)] = (usedWeeks[weekKey(k)] || 0) + 1
        frozenDays.push(k)
      } else {
        run = 0
      }
    }
  }
  const freezesLeft = FREEZES_PER_WEEK - (usedWeeks[weekKey(today)] || 0)

  const pp = planProgress(member, plan, logs, today)
  if (pp?.stageDone.length) earn('plan_stage', pp.stageDone[0])
  if (pp?.completedOn) earn('plan_done', pp.completedOn)
  for (const k of state.pastPlans?.[member.id] || []) { earn('plan_stage', k.firstStage); earn('plan_done', k.completedOn) }
  // Friends who joined through this device's invite link count for the device owner.
  if (member.id === ownerId(state)) {
    const joins = (state.referral?.dates || []).filter((d) => typeof d === 'string').sort()
    for (const n of AMBASSADOR_TIERS) if (joins.length >= n) earn(`ambassador_${n}`, joins[n - 1] <= today ? joins[n - 1] : today)
  }

  xp += Object.keys(badges).length * XP_PER_BADGE
  const preLevel = levelForXp(xp)
  if (preLevel >= 5) earn('level_5', today)
  if (preLevel >= 10) earn('level_10', today)
  xp += ((badges.level_5 ? 1 : 0) + (badges.level_10 ? 1 : 0)) * XP_PER_BADGE

  const level = levelForXp(xp)
  return { xp, level, rank: rankFor(level), levelFloor: xpForLevel(level), levelCeil: xpForLevel(level + 1),
    streak: run, longestStreak: longest, frozenDays, freezesLeft, badges, dayInfo, plan: pp, counts }
}

/**
 * One member's Monday–Sunday week. `weekStart` is a Monday day key.
 * Returns per-day progress and totals for the recap card.
 */
export function weekRecap(member, state, weekStart, stats = null) {
  const logs = state.logs?.[member.id] || {}
  const plan = state.plans?.[member.id] || null
  const days = []
  const totals = { water: 0, steps: 0, active: 0, mindful: 0, veggies: 0 }
  let activeDays = 0, perfectDays = 0, tasksDone = 0, xp = 0, best = null
  for (let i = 0; i < 7; i++) {
    const k = addDays(weekStart, i)
    const day = logs[k]
    const targets = day?._t || targetsFor(member, plan, logs, k)
    const ev = day ? evaluateDay(day, targets) : { done: 0, total: Object.keys(targets).length, perfect: false, streakDay: false }
    days.push({ key: k, done: ev.done, total: ev.total, perfect: ev.perfect, frozen: Boolean(stats?.frozenDays?.includes(k)) })
    if (ev.streakDay) activeDays++
    if (ev.perfect) perfectDays++
    tasksDone += ev.done
    xp += ev.done * XP_PER_TASK + (ev.perfect ? XP_PERFECT_DAY : 0)
    if (ev.done && (!best || ev.done / ev.total > best.done / best.total)) best = { key: k, done: ev.done, total: ev.total }
    for (const id of Object.keys(totals)) if (typeof day?.[id] === 'number') totals[id] += day[id]
  }
  return { weekStart, weekEnd: addDays(weekStart, 6), days, activeDays, perfectDays, tasksDone, xp, best, totals }
}

/** The week to recap: last week from Monday to Saturday, this week on Sunday (it ends today). */
export function recapWeekStart(today = dayKey()) {
  const [y, m, d] = today.split('-').map(Number)
  const sunday = new Date(y, m - 1, d).getDay() === 0
  return sunday ? weekKey(today) : addDays(weekKey(today), -7)
}

export function familyStreakDays(state, today = dayKey()) {
  const members = state.members || []
  if (members.length < 2) return new Set()
  const sets = members.map((m) => {
    const logs = state.logs?.[m.id] || {}
    const plan = state.plans?.[m.id]
    return new Set(Object.keys(logs).filter((k) => k <= today && evaluateDay(logs[k], logs[k]._t || targetsFor(m, plan, logs, k)).streakDay))
  })
  return new Set([...sets[0]].filter((k) => sets.every((s) => s.has(k))))
}

// ── Health snapshot and tips (general wellness, not medical advice) ────────
export function bmi(member) {
  const age = ageOn(member.dob)
  if (!member.heightCm || !member.weightKg || age == null || age < 20) return null
  const v = member.weightKg / (member.heightCm / 100) ** 2
  const category = v < 18.5 ? 'under' : v < 25 ? 'healthy' : v < 30 ? 'over' : 'obese'
  return { value: Math.round(v * 10) / 10, category, asianRisk: v >= 23 && v < 25 }
}

export function averages(member, state, today = dayKey(), days = 7) {
  const logs = state.logs?.[member.id] || {}
  const out = {}
  for (const id of ['water', 'steps', 'active', 'sleep', 'veggies', 'mindful']) {
    const vals = []
    for (let i = 1; i <= days; i++) { const v = logs[addDays(today, -i)]?.[id]; if (typeof v === 'number') vals.push(v) }
    if (vals.length >= 3) out[id] = vals.reduce((a, b) => a + b, 0) / vals.length
  }
  return out
}

// Returns [{ key, params, plan? }] — text lives in the message catalogues (tips.*).
export function tipsFor(member, state, today = dayKey()) {
  const t = baseTargets(member)
  const avg = averages(member, state, today)
  const tips = []
  const r1 = (n) => Math.round(n * 10) / 10
  if (!Object.keys(avg).length) tips.push({ key: 'start' })
  if (avg.sleep != null && 'sleep' in t && avg.sleep < t.sleep) tips.push({ key: 'sleep', params: { avg: r1(avg.sleep), target: t.sleep }, plan: 'sleepWell' })
  if (avg.water != null && 'water' in t && avg.water < t.water) tips.push({ key: 'water', params: { avg: r1(avg.water), target: t.water }, plan: 'hydrate' })
  if (avg.steps != null && 'steps' in t && avg.steps < t.steps) tips.push({ key: 'steps', params: { avg: Math.round(avg.steps), target: t.steps }, plan: 'stepUp' })
  if (avg.active != null && 'active' in t && avg.active < t.active) tips.push({ key: 'active', params: { avg: Math.round(avg.active), target: t.active }, plan: 'activeKid' })
  if (avg.veggies != null && avg.veggies < 5) tips.push({ key: 'veggies', params: { avg: r1(avg.veggies) } })
  if (avg.mindful != null && 'mindful' in t && avg.mindful < t.mindful) tips.push({ key: 'mindful', params: { avg: Math.round(avg.mindful), target: t.mindful }, plan: 'calm' })
  const b = bmi(member)
  if (b?.category === 'under') tips.push({ key: 'bmiLow', params: { bmi: b.value } })
  if (b && (b.category === 'over' || b.category === 'obese' || b.asianRisk)) tips.push({ key: 'bmiHigh', params: { bmi: b.value }, plan: 'stepUp' })
  if (Object.keys(avg).length && tips.length === 0) tips.push({ key: 'great' })
  const avail = new Set(availablePlans(member))
  return tips.map((tip) => (tip.plan && !avail.has(tip.plan) ? { ...tip, plan: undefined } : tip))
}
