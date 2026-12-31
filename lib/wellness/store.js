'use client'
// On-device store for family profiles and daily logs (localStorage).
// Nothing here is sent to a server. A version field allows future migrations
// (e.g. to cloud sync when accounts arrive).
import { useSyncExternalStore } from 'react'
import { dayKey, targetsFor, planProgress, TASKS } from './engine'
import { mergeShared, sharedPart, cleanMembers } from './sync'
import { track } from '@/lib/analytics'

const KEY = 'zodiacsign.wellness'
const VERSION = 2
export const MAX_MEMBERS = 8

// `deleted` holds removal times so a removal also syncs to family devices; `family` holds this device's
// family-sharing credentials (the key never leaves family devices).
const empty = () => ({ version: VERSION, activeId: null, members: [], logs: {}, plans: {}, pastPlans: {}, deleted: {}, seenBadges: {}, reminders: null, notify: null, family: null, referral: null })

let state = null

/**
 * v1 tracked health habits (water, steps, sleep…); v2 tracks astrology rituals.
 * Keeps profiles, birth details, the horoscope history and everything device-level;
 * drops body measurements, retired items and health plans.
 */
export function migrate(data) {
  if (!data || typeof data !== 'object') return null
  if (data.version === VERSION) return data
  if (data.version !== 1) return null
  const members = (Array.isArray(data.members) ? data.members : []).filter((m) => m && typeof m === 'object').map((m) => {
    const { heightCm, weightKg, activity, ...rest } = m
    return { ...rest, hidden: (m.hidden || []).filter((id) => TASKS[id]) }
  })
  const logs = {}
  for (const [id, days] of Object.entries(data.logs || {})) {
    logs[id] = {}
    for (const [k, day] of Object.entries(days || {})) {
      const out = {}
      for (const [f, v] of Object.entries(day || {})) if (TASKS[f] || f === '_first') out[f] = v
      if (day?._ts) out._ts = Object.fromEntries(Object.entries(day._ts).filter(([f]) => TASKS[f]))
      if (Object.keys(out).some((f) => TASKS[f])) logs[id][k] = out
    }
  }
  return { ...data, version: VERSION, members, logs, plans: {}, pastPlans: {} }
}
const listeners = new Set()

function load() {
  if (typeof window === 'undefined') return null
  try {
    const raw = window.localStorage.getItem(KEY)
    const parsed = raw ? JSON.parse(raw) : null
    const migrated = parsed ? migrate(parsed) : null
    if (!migrated) return empty()
    // Drop profiles that would break the screens (see validateMember in ./sync) and save the repair.
    const members = cleanMembers(migrated.members)
    const repaired = members.length !== (migrated.members || []).length || members.some((m, i) => m !== migrated.members[i])
    const out = { ...empty(), ...migrated, members }
    if (!members.some((m) => m.id === out.activeId)) out.activeId = members[0]?.id || null
    if (repaired) track('client_error', 'member-dropped')
    if (repaired || parsed.version !== VERSION) {
      try { window.localStorage.setItem(KEY, JSON.stringify(out)) } catch { /* ignore */ }
    }
    return out
  } catch {
    return empty()
  }
}

function snapshot() {
  if (state === null) state = load()
  return state
}

// True after the last write to this phone's storage failed (full, blocked or private mode).
// The app keeps working from memory; screens show a small notice so nobody assumes it was saved.
let persistFailed = false
const failing = new Set()
const saveListeners = new Set()
/** Record whether a write to on-device storage worked; `source` names the writer (also lib/account/client.js). */
export function notePersist(ok, source = 'wellness') {
  if (ok) failing.delete(source); else failing.add(source)
  if (persistFailed === failing.size > 0) return
  persistFailed = failing.size > 0
  saveListeners.forEach((l) => l())
}

function commit(next) {
  state = next
  try { window.localStorage.setItem(KEY, JSON.stringify(state)); notePersist(true) } catch { notePersist(false) }
  listeners.forEach((l) => l())
}

/** true while the latest save to this phone failed. */
export function useSaveStatus() {
  return useSyncExternalStore(
    (l) => { saveListeners.add(l); return () => saveListeners.delete(l) },
    () => persistFailed,
    () => false,
  )
}

function subscribe(listener) {
  listeners.add(listener)
  const onStorage = (e) => { if (e.key === KEY) { state = load(); listener() } }
  window.addEventListener('storage', onStorage)
  return () => { listeners.delete(listener); window.removeEventListener('storage', onStorage) }
}

/** null during server render / first hydration pass, then the live state. */
export function useWellness() {
  return useSyncExternalStore(subscribe, snapshot, () => null)
}

const uid = () => Math.random().toString(36).slice(2, 10)

/** Tells the install banner (components/InstallPrompt.js) that someone is using the app. */
function engaged() {
  try { window.dispatchEvent(new Event('zs:engaged')) } catch { /* not in a browser */ }
}

export const actions = {
  addMember(data) {
    const s = snapshot()
    if (s.members.length >= MAX_MEMBERS) return null
    const member = { id: uid(), createdAt: dayKey(), hidden: [], ...data, updatedAt: Date.now() }
    commit({ ...s, members: [...s.members, member], activeId: s.activeId || member.id })
    track('member_add', s.members.length ? 'more' : 'first')
    engaged()
    return member.id
  },
  updateMember(id, data) {
    const s = snapshot()
    commit({ ...s, members: s.members.map((m) => (m.id === id ? { ...m, ...data, updatedAt: Date.now() } : m)) })
  },
  removeMember(id) {
    const s = snapshot()
    const strip = (obj) => { const o = { ...obj }; delete o[id]; return o }
    const members = s.members.filter((m) => m.id !== id)
    commit({ ...s, members, logs: strip(s.logs), plans: strip(s.plans), pastPlans: strip(s.pastPlans), seenBadges: strip(s.seenBadges),
      deleted: { ...(s.deleted || {}), [id]: Date.now() },
      activeId: s.activeId === id ? members[0]?.id || null : s.activeId })
  },
  setActive(id) { commit({ ...snapshot(), activeId: id }) },

  /** Set a task value for a member on a day. Snapshots that day's targets the first time. */
  log(memberId, taskId, value, key = dayKey()) {
    const s = snapshot()
    const member = s.members.find((m) => m.id === memberId)
    if (!member || !TASKS[taskId]) return
    const memberLogs = s.logs[memberId] || {}
    const day = { ...(memberLogs[key] || {}) }
    if (!day._t) day._t = targetsFor(member, s.plans[memberId], memberLogs, key)
    if (!day._first) day._first = new Date().toISOString().slice(0, 11) + new Date().toTimeString().slice(0, 8)
    day[taskId] = value
    day._ts = { ...(day._ts || {}), [taskId]: Date.now() }
    commit({ ...s, logs: { ...s.logs, [memberId]: { ...memberLogs, [key]: day } } })
    if (value) engaged()
  },

  startPlan(memberId, planId) {
    const s = snapshot()
    const member = s.members.find((m) => m.id === memberId)
    const old = s.plans[memberId]
    const pastPlans = { ...s.pastPlans }
    if (old && !old.removed && member) {
      const pp = planProgress(member, old, s.logs[memberId] || {})
      if (pp?.stageDone.length) pastPlans[memberId] = [...(pastPlans[memberId] || []), { id: old.id, firstStage: pp.stageDone[0], completedOn: pp.completedOn }]
    }
    // Today's targets were snapshotted under the old plan; refresh them.
    const today = dayKey()
    const logs = { ...(s.logs[memberId] || {}) }
    // Stopping a plan leaves a dated marker so the stop also syncs to family devices.
    const plans = { ...s.plans, [memberId]: planId ? { id: planId, start: today, updatedAt: Date.now() } : { removed: true, updatedAt: Date.now() } }
    if (logs[today] && member) logs[today] = { ...logs[today], _t: targetsFor(member, plans[memberId], logs, today) }
    commit({ ...s, plans, pastPlans, logs: { ...s.logs, [memberId]: logs } })
    if (planId) track('plan_start', planId.toLowerCase())
  },

  markBadgesSeen(memberId, ids) {
    const s = snapshot()
    commit({ ...s, seenBadges: { ...s.seenBadges, [memberId]: [...new Set([...(s.seenBadges[memberId] || []), ...ids])] } })
  },
  setReminders(reminders) { commit({ ...snapshot(), reminders }) },
  /** Notification preferences: { quiet: { on, start, end }, pausedUntil } */
  setNotify(patch) { const s = snapshot(); commit({ ...s, notify: { ...(s.notify || {}), ...patch } }) },
  /** Device-level invite code and the dates friends joined through it (never synced to family). */
  setReferral(patch) { const s = snapshot(); commit({ ...s, referral: { ...(s.referral || {}), ...patch } }) },

  /** A backup file: profiles, logs and badges only. Never the family key, invite code or device settings. */
  exportJson() {
    const { family, referral, notify, ...rest } = snapshot() // eslint-disable-line no-unused-vars
    return JSON.stringify(rest, null, 2)
  },
  /** Restores a backup but keeps this device's family link, invite code and notification settings. */
  importJson(text) {
    const parsed = migrate(JSON.parse(text))
    if (!parsed || !Array.isArray(parsed.members)) throw new Error('invalid')
    const members = cleanMembers(parsed.members)
    if (parsed.members.length && !members.length) throw new Error('invalid')
    const s = snapshot()
    const activeId = members.some((m) => m.id === parsed.activeId) ? parsed.activeId : members[0]?.id || null
    commit({ ...empty(), ...parsed, members, activeId, family: s.family, referral: s.referral, notify: s.notify })
  },
  resetAll() { commit({ ...empty(), referral: snapshot().referral }) },
  /** Takes a whole merged state (lib/move/data.js mergeDevice, used by the move page). */
  adopt(next) { commit({ ...empty(), ...next, version: VERSION }) },

  // ── Family sharing ──
  setFamily(family) { commit({ ...snapshot(), family }) },
  /** Merge a decrypted remote copy into local data; returns the merged shared part. */
  applyRemote(remote, version) {
    const s = snapshot()
    const merged = mergeShared(sharedPart(s), remote)
    const members = merged.members
    const activeId = members.some((m) => m.id === s.activeId) ? s.activeId : members[0]?.id || null
    commit({ ...s, ...merged, activeId, family: s.family ? { ...s.family, version } : s.family })
    return merged
  },
  /** Replace the synced part with another copy (a different account signed in on this device). */
  replaceShared(shared) {
    const s = snapshot()
    const merged = mergeShared(shared, shared)
    const activeId = merged.members.some((m) => m.id === s.activeId) ? s.activeId : merged.members[0]?.id || null
    commit({ ...s, ...merged, activeId, seenBadges: {} })
  },
  setFamilyVersion(version) { const s = snapshot(); if (s.family) commit({ ...s, family: { ...s.family, version } }) },
}

export function getState() { return snapshot() }
