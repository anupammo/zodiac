// Cosmic ritual tracker: pure functions, no storage or UI.
// Each family member gets a short daily set of astrology rituals (read the
// day's guidance, check the Panchang, wear the lucky colour, chant their
// planet's mantra, follow the day's "do", set an intention, log their mood).
// XP, levels, streaks, badges and practice plans are all DERIVED from the day
// logs, so they can never drift or be double-awarded.

export const XP_PER_TASK = 10
export const XP_PERFECT_DAY = 30
export const XP_PER_BADGE = 50
export const STREAK_MIN_TASKS = 3
export const FREEZES_PER_WEEK = 1

// ── Age groups ──────────────────────────────────────────────────────────────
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

// Ritual catalogue. 'check' is done / not done; 'scale' is a 1–5 rating (done once set).
// `ring` groups rituals into the three rings: Know, Align and Spirit.
export const TASKS = {
  horoscope: { icon: 'star',    kind: 'check', ring: 'know' },
  panchang:  { icon: 'calendar', kind: 'check', ring: 'know' },
  color:     { icon: 'palette', kind: 'check', ring: 'align' },
  do:        { icon: 'scroll',  kind: 'check', ring: 'align' },
  mantra:    { icon: 'om',      kind: 'check', ring: 'spirit' },
  intention: { icon: 'eye',     kind: 'check', ring: 'spirit' },
  mood:      { icon: 'moon',    kind: 'scale', ring: 'spirit' },
}
export const RINGS = ['know', 'align', 'spirit']

// Which rituals apply to a member. Young children get the simple ones a parent can do for them.
export function baseTargets(member, date = new Date()) {
  const g = ageGroup(ageOn(member.dob, date))
  const t = { horoscope: true, color: true }
  if (g === 'child') Object.assign(t, { mantra: true, intention: true, mood: true })
  if (g === 'teen' || g === 'adult' || g === 'senior') Object.assign(t, { panchang: true, do: true, mantra: true, intention: true, mood: true })
  for (const id of member.hidden || []) delete t[id]
  return t
}

// ── Practice plans (sadhana) ────────────────────────────────────────────────
// A plan follows one ritual; each stage is passed after doing it on that many days in total.
export function planDefs() {
  return {
    mantra21:    { task: 'mantra',    stages: [7, 14, 21], for: ['child', 'teen', 'adult', 'senior'] },
    intention40: { task: 'intention', stages: [10, 20, 40], for: ['child', 'teen', 'adult', 'senior'] },
    moonDiary:   { task: 'mood',      stages: [7, 14, 28], for: ['child', 'teen', 'adult', 'senior'] },
    panchang30:  { task: 'panchang',  stages: [7, 15, 30], for: ['teen', 'adult', 'senior'] },
    colors9:     { task: 'color',     stages: [3, 6, 9],   for: ['infant', 'toddler', 'preschool', 'child', 'teen', 'adult', 'senior'] },
  }
}

export function availablePlans(member) {
  const g = ageGroup(ageOn(member.dob))
  const t = baseTargets(member)
  return Object.entries(planDefs(member)).filter(([, p]) => p.for.includes(g) && p.task in t).map(([id]) => id)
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

// Walk the plan from its start day; returns the current stage (stages.length = finished).
export function planProgress(member, plan, logs, today = dayKey()) {
  if (!plan || !plan.id) return null
  const def = planDefs(member)[plan.id]
  if (!def) return null
  let stage = 0, total = 0, completedOn = null
  const stageDone = []
  for (let k = plan.start; k <= today && stage < def.stages.length; k = addDays(k, 1)) {
    if (isDone(def.task, logs?.[k]?.[def.task], true)) {
      total++
      if (total >= def.stages[stage]) { stageDone.push(k); stage++; if (stage === def.stages.length) completedOn = k }
    }
  }
  const prev = stage > 0 ? def.stages[stage - 1] : 0
  const goal = def.stages[Math.min(stage, def.stages.length - 1)]
  return { id: plan.id, task: def.task, stages: def.stages, stage, total, hits: total - prev, need: goal - prev, stageDone, completedOn, target: goal }
}

// Targets for a member on a given day: base targets, with the active plan's stage overriding its task.
export function targetsFor(member, plan, logs, key = dayKey()) {
  const [y, m, d] = key.split('-').map(Number)
  const t = baseTargets(member, new Date(y, m - 1, d))
  return t
}

// ── Day evaluation ──────────────────────────────────────────────────────────
export function isDone(taskId, value) {
  const kind = TASKS[taskId]?.kind
  if (kind === 'check') return value === true
  if (kind === 'scale') return typeof value === 'number' && value >= 1 && value <= 5
  return false
}

export function evaluateDay(day, targets) {
  // Only current rituals count (older synced days may carry retired items).
  const ids = Object.keys(targets).filter((id) => TASKS[id])
  const done = ids.filter((id) => isDone(id, day?.[id]))
  return { total: ids.length, done: done.length, doneIds: done,
    perfect: ids.length > 0 && done.length === ids.length,
    streakDay: done.length >= Math.min(STREAK_MIN_TASKS, ids.length) && done.length > 0 }
}

// Ring fill 0..1 for know / align / spirit.
export function rings(day, targets) {
  const out = {}
  for (const ring of RINGS) {
    const ids = Object.keys(targets).filter((id) => TASKS[id]?.ring === ring)
    if (!ids.length) { out[ring] = null; continue }
    out[ring] = ids.filter((id) => isDone(id, day?.[id])).length / ids.length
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
  panchang_7:   { icon: 'calendar', tier: 'silver' },
  color_7:      { icon: 'palette', tier: 'silver' },
  mantra_21:    { icon: 'om',     tier: 'gold' },
  mood_7:       { icon: 'moon',   tier: 'silver' },
  intention_7:  { icon: 'eye',    tier: 'silver' },
  do_7:         { icon: 'scroll', tier: 'silver' },
  birth_chart:  { icon: 'planet', tier: 'bronze' },
  family_circle: { icon: 'family', tier: 'silver' },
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
  const counts = { horoscope: 0, panchang: 0, color: 0, mantra: 0, mood: 0, intention: 0, do: 0 }
  const COUNT_BADGE = { horoscope: ['cosmic_7', 7], panchang: ['panchang_7', 7], color: ['color_7', 7], mantra: ['mantra_21', 21], mood: ['mood_7', 7], intention: ['intention_7', 7], do: ['do_7', 7] }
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
      if (id in targets && isDone(id, day[id])) {
        counts[id]++
        if (counts[id] >= COUNT_BADGE[id][1]) earn(COUNT_BADGE[id][0], k)
      }
    }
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
  // A full birth chart (date, time and place) and a family of three charts.
  if (member.dob && member.birthTime && member.birthCity) earn('birth_chart', keys[0] || today)
  // Friends who joined through this device's invite link count for the device owner.
  if (member.id === ownerId(state)) {
    if ((state.members || []).filter((m) => m.dob).length >= 3) earn('family_circle', keys[0] || today)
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
  const totals = { mantra: 0, color: 0, mood: 0, moodSum: 0 }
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
    if (day?.mantra === true) totals.mantra++
    if (day?.color === true) totals.color++
    if (typeof day?.mood === 'number') { totals.mood++; totals.moodSum += day.mood }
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
