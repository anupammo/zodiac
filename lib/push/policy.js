// When a due reminder is actually sent: caps, fatigue tiers, "already came"
// and the sky + morning merge (docs/PUSH_STRATEGY.md §2–§6).
// Pure functions: no I/O, no clock. Everything they need is passed in, so the
// rules can be unit-tested across timezones, DST and a whole simulated lifecycle.
import { partsIn, zonedToUtc, inQuiet, localTimeIn } from './schedule'

const MIN = 60000
const HOUR = 60 * MIN
const DAY = 24 * HOUR

export const DAILY_CAP = 2
export const GAP_MS = 90 * MIN
export const EVENING_START = '18:00'
export const STALE_MS = 30 * MIN
export const MAX_DEFER_MS = 3 * HOUR // a reminder can wait out the 90-minute gap, but not drift for hours
// sky > morning > week > recap > mantra > log (winback is a single, separate message)
export const PRIORITY = ['sky', 'morning', 'week', 'recap', 'mantra', 'log']
const WEEKLY_KINDS = ['week', 'recap', 'winback']
export const PUSH_KINDS = [...PRIORITY, 'winback', 'test']

export const ASLEEP_DAYS = 45
export const TIERS = { active: 'active', cooling: 'cooling', dormant: 'dormant', winback: 'winback', asleep: 'asleep' }
const TIER_KINDS = { cooling: ['morning', 'sky', 'week'], dormant: ['sky', 'week'] }

const ms = (v) => (v == null || v === '' ? null : typeof v === 'number' ? v : new Date(v).getTime())

/** Local calendar day of `nowMs` in `tz` as { y, m, d, key, num } (num = days since 1970-01-01). */
export function localDay(nowMs, tz) {
  const p = partsIn(nowMs, tz)
  const num = Math.round(Date.UTC(p.y, p.m - 1, p.d) / DAY)
  const key = `${p.y}-${String(p.m).padStart(2, '0')}-${String(p.d).padStart(2, '0')}`
  return { y: p.y, m: p.m, d: p.d, key, num }
}

/** UTC ms of local `HH:MM` on the local day of `nowMs` in `tz`. */
export function atLocal(nowMs, tz, hhmm) {
  const day = localDay(nowMs, tz)
  const [h, min] = hhmm.split(':').map(Number)
  return zonedToUtc(day.y, day.m, day.d, h, min, tz)
}

/**
 * Fatigue tier of a device.
 * state: { lastOpenAt, unopened, winbackAt } (times as ms, Date or ISO string).
 * A device that has never reported an open counts as just opened (new, or from before tracking).
 */
export function tierOf(state, nowMs) {
  const lastOpen = ms(state.lastOpenAt)
  const days = lastOpen == null ? 0 : (nowMs - lastOpen) / DAY
  if (days >= ASLEEP_DAYS) return TIERS.asleep
  if (days >= 28) {
    const winback = ms(state.winbackAt)
    // Once per absence: a win-back sent before the last open doesn't count.
    if (winback == null || (lastOpen != null && winback < lastOpen)) return TIERS.winback
    return TIERS.dormant
  }
  if (days >= 21) return TIERS.dormant
  if ((state.unopened || 0) >= 5 || days >= 7) return TIERS.cooling
  return TIERS.active
}

/** How many notifications this device has had on today's local date. */
export function sentToday(state, nowMs, tz) {
  return state.sentDay === localDay(nowMs, tz).key ? state.sentCount || 0 : 0
}

const isEvening = (nowMs, tz) => localTimeIn(nowMs, tz) >= EVENING_START

/**
 * Decide one due reminder.
 * input: {
 *   kind, nowMs, tz, dueAt (the row's next_at), localTime (the chosen HH:MM),
 *   plannedAt: when the reminder was meant to go, without the device's jitter (defaults to dueAt, else nowMs),
 *   jitterMs: the device's stable jitter (so a past send's planned time can be told apart from its real time),
 *   quiet: { start, end } | null, pausedUntil,
 *   state: { sentDay, sentCount, lastPushAt, lastOpenAt, unopened, winbackAt },
 *   kinds: kinds this device has turned on,
 *   skySentToday: whether today's sky alert already went out (alone or merged),
 *   skyEvent: today's sky event or null,
 *   morningDueAt: when today's morning reminder is next due, if it is not due in this tick (sky waits for it),
 *   staleMs: how late it may be before it is dropped as stale (default STALE_MS, 30 minutes),
 * }
 * returns { action: 'send' | 'skip' | 'defer', reason, kind, merge?, until?, sleep? }
 *   reason for skips: legacy, none (sky without an event), stale, quiet, tier, merged, seen, cap.
 *   merge: 'sky' when the morning notification also carries today's sky alert (sky line first).
 *   until: for 'defer', when to look again (the same day).
 *   sleep: the device is asleep; the server looks at its reminders again only in a week (an open wakes them).
 */
export function decide(input) {
  const { kind, nowMs, tz, quiet = null, kinds = [], skyEvent = null } = input
  const state = input.state || {}
  const jitterMs = input.jitterMs || 0
  const skip = (reason, extra) => ({ action: 'skip', reason, kind, ...extra })
  if (!PRIORITY.includes(kind)) return skip('legacy')
  if (kind === 'sky' && !skyEvent) return skip('none')
  if (kind === 'sky' && input.skySentToday) return skip('merged')
  const dueAt = ms(input.dueAt)
  // staleMs: a longer late window for a reminder the sleep gate held back (lib/push/wake.js).
  if (dueAt != null && nowMs - dueAt > (input.staleMs ?? STALE_MS)) return skip('stale')
  // Quiet hours and the evening slot follow the time the person chose, not the jitter added to it:
  // a 21:58 reminder is not "quiet" because it leaves at 22:01.
  const planned = Math.min(nowMs, ms(input.plannedAt) ?? dueAt ?? nowMs)
  const paused = ms(input.pausedUntil)
  if ((paused != null && paused > nowMs) || inQuiet(localTimeIn(planned, tz), quiet?.start, quiet?.end)) return skip('quiet')
  // Later than the usual 30 minutes (only with the sleep gate's longer window): the send time counts
  // too. It must not land in quiet hours, and a reminder that slipped into the next local day is stale.
  const late = dueAt != null && nowMs - dueAt > STALE_MS
  if (late && inQuiet(localTimeIn(nowMs, tz), quiet?.start, quiet?.end)) return skip('quiet')
  if (late && localDay(nowMs, tz).key !== localDay(planned, tz).key) return skip('stale')

  const tier = tierOf(state, nowMs)
  const lastPush = ms(state.lastPushAt)
  if (tier === TIERS.asleep) return skip('tier', { sleep: true })
  if (tier === TIERS.dormant) {
    if (!TIER_KINDS.dormant.includes(kind)) return skip('tier')
    if (lastPush != null && nowMs - lastPush < 7 * DAY) return skip('tier')
  }
  if (tier === TIERS.cooling) {
    if (!TIER_KINDS.cooling.includes(kind)) return skip('tier')
    if (kind === 'morning' && !morningDay(nowMs, tz)) return skip('tier') // alternate days
  }

  // Already came: the app was opened since 04:00 today (morning) or in the last 3 hours (evening kinds).
  const lastOpen = ms(state.lastOpenAt)
  const openedToday = lastOpen != null && lastOpen <= nowMs && lastOpen >= atLocal(nowMs, tz, '04:00')
  if (lastOpen != null && lastOpen <= nowMs) {
    if (kind === 'morning' && openedToday) return skip('seen')
    if ((kind === 'mantra' || kind === 'log') && nowMs - lastOpen < 3 * HOUR) return skip('seen')
  }

  // Caps: 2 a day, 1 in the evening, 90 minutes apart (the win-back too).
  const today = localDay(nowMs, tz).key
  if (sentToday(state, nowMs, tz) >= DAILY_CAP) return skip('cap')
  const evening = isEvening(planned, tz) || (late && isEvening(nowMs, tz))
  if (evening && lastPush != null && localDay(lastPush, tz).key === today && isEvening(lastPush - jitterMs, tz)) return skip('cap')
  if (lastPush != null && nowMs - lastPush < GAP_MS) {
    const until = lastPush + GAP_MS + MIN
    const plannedLocal = input.localTime ? atLocal(nowMs, tz, input.localTime) : planned
    const sameDay = localDay(until, tz).key === today
    const crossesEvening = !evening && isEvening(until, tz)
    const quietThen = inQuiet(localTimeIn(until, tz), quiet?.start, quiet?.end)
    if (sameDay && !crossesEvening && !quietThen && until - plannedLocal <= MAX_DEFER_MS) return { action: 'defer', reason: 'gap', kind, until }
    return skip('cap')
  }

  if (tier === TIERS.winback) {
    // The single "your month ahead" message takes the place of whatever was due.
    return { action: 'send', reason: 'winback', kind: 'winback', tier }
  }

  // A sky day: when the morning horoscope is still to come today, the sky alert waits for it and
  // goes out inside that one notification (§3), instead of using up a second slot.
  if (kind === 'sky' && kinds.includes('morning') && morningComing(input, { tier, openedToday, nowMs, tz, today })) {
    return { action: 'defer', reason: 'merge', kind, until: ms(input.morningDueAt) }
  }

  if (kind === 'morning' && skyEvent && kinds.includes('sky') && !input.skySentToday) {
    return { action: 'send', reason: 'ok', kind, merge: 'sky' }
  }
  return { action: 'send', reason: 'ok', kind }
}

/**
 * The morning that carries "your month ahead" (docs/YEARLY_2027.md "Push"): the 1st of the
 * device's local month; for a cooling device (mornings on alternate days only) whose 1st is
 * not a morning day, the 2nd. Pure: the same answer whenever it is asked that day.
 */
export function monthAheadDay(nowMs, tz, cooling = false) {
  const day = localDay(nowMs, tz)
  const firstIsMorning = (day.num - (day.d - 1)) % 2 === 0
  if (day.d === 1) return !cooling || firstIsMorning
  return day.d === 2 && cooling && !firstIsMorning
}

/** Cooling devices get the morning horoscope on alternate local days. */
const morningDay = (nowMs, tz) => localDay(nowMs, tz).num % 2 === 0

/** True when today's morning reminder is still ahead and will be sent, so a sky alert can ride on it. */
function morningComing(input, { tier, openedToday, nowMs, tz, today }) {
  const at = ms(input.morningDueAt)
  if (at == null || at <= nowMs || at - nowMs > MAX_DEFER_MS) return false
  if (localDay(at, tz).key !== today) return false
  if (openedToday) return false // the morning will be skipped as "seen"
  if (tier === TIERS.dormant || tier === TIERS.winback) return false
  if (tier === TIERS.cooling && !morningDay(at, tz)) return false
  const quiet = input.quiet
  const paused = ms(input.pausedUntil)
  if (paused != null && paused > at) return false
  if (inQuiet(localTimeIn(at, tz), quiet?.start, quiet?.end) || isEvening(at, tz)) return false
  return true
}

/** State after a send (what the server writes back to push_subscriptions). */
export function afterSend(state, nowMs, tz, kind) {
  const day = localDay(nowMs, tz).key
  return {
    ...state,
    sentDay: day,
    sentCount: (state.sentDay === day ? state.sentCount || 0 : 0) + 1,
    lastPushAt: nowMs,
    unopened: Math.min(1000, (state.unopened || 0) + 1),
    winbackAt: kind === 'winback' ? nowMs : state.winbackAt ?? null,
  }
}

/**
 * Decide every reminder of one device that is due in the same tick, so caps and
 * the sky + morning merge are evaluated together. `due` = [{ kind, dueAt, localTime }].
 * Returns { decisions: [{ ...decision, due }], state, skySent }.
 */
export function decideGroup(base, due) {
  let state = { ...(base.state || {}) }
  let skySent = Boolean(base.skySentToday)
  // Priority order, except that a due morning goes first when a sky alert is also due: it carries both.
  const rank = (k) => (k === 'morning' && due.some((d) => d.kind === 'sky') ? -1 : PRIORITY.indexOf(k) < 0 ? 99 : PRIORITY.indexOf(k))
  const order = [...due].sort((a, b) => rank(a.kind) - rank(b.kind))
  const decisions = []
  for (const d of order) {
    const r = decide({ ...base, ...d, state, skySentToday: skySent })
    if (r.action === 'send') {
      state = afterSend(state, base.nowMs, base.tz, r.kind)
      if (r.kind === 'sky' || r.merge === 'sky') skySent = true
    }
    decisions.push({ ...r, due: d })
  }
  return { decisions, state, skySent }
}

// ── Delivery options ────────────────────────────────────────────────────────

/** Seconds a push service should keep trying to deliver (stale reminders are worse than none). */
export function ttlFor(kind, nowMs, tz) {
  if (kind === 'morning') {
    // Until 11:00 local, at most 4 hours; at least 30 minutes so a late-morning reminder can still land.
    const left = atLocal(nowMs, tz, '11:00') - nowMs
    return Math.round(Math.min(4 * HOUR, Math.max(30 * MIN, left)) / 1000)
  }
  if (kind === 'sky' || kind === 'week' || kind === 'recap') return 6 * 3600
  if (kind === 'winback') return 24 * 3600
  return 3600 // mantra, log, test
}

export const urgencyFor = (kind) => (WEEKLY_KINDS.includes(kind) ? 'low' : 'normal')

/** Push-service topic (≤ 32 chars, URL-safe base64 alphabet): an offline phone keeps only the newest of each kind. */
export const topicFor = (kind) => `zs-${kind}`.replace(/[^A-Za-z0-9_-]/g, '').slice(0, 32)

/** Stable 0–240 s per-device offset so a million 07:30 reminders don't leave in the same second. */
export function jitterFor(endpoint) {
  let h = 0x811c9dc5
  const s = String(endpoint || '')
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 0x01000193) >>> 0
  }
  return h % 241
}
