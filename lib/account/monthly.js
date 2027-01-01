// Monthly account retention without a scheduler of its own (docs/ACCOUNTS.md "Schedule").
//
// The 5-minute push cron (/api/push/cron) calls monthlyRetention() after the sender, and only on a
// tick that already queried the database (the sleep gate read its root, or the sender ran). An idle
// tick never gets here, so the job adds no database wake: the gate's 3-hour safety net guarantees such
// a tick at least every 3 hours, so the job starts within about 3 hours of its start time.
//
// At most once per UTC calendar month, on or after the 2nd at 03:20 UTC. Markers in the Next.js Data
// Cache (tag RETENTION_TAG), each written once:
//   month(YYYY-MM)  written when this month's run finished (or was skipped: schema not there yet)
//   day(YYYY-MM-DD) the claim of today's attempt: a failed or timed-out run is retried the next day,
//                   not on every tick that queries. Two calls that both miss the claim at the same
//                   moment can both start (the cache has no compare-and-set); see docs/ACCOUNTS.md.
// Each marker is read at the top level of the call, never inside another cached callback: there
// Next.js skips the read (unstable_cache nested in unstable_cache always computes).
// A tick with the month marker costs one cache read and no query. If the cache loses a marker (an
// eviction, a purge, a deployment whose cache key differs), the job runs again later that month. That
// is harmless: report mode only counts; enforce records a notice only when none is on record since
// the last visit (so no second notice), and deletes only 30 days after a recorded notice.
import { randomUUID } from 'node:crypto'
import { AsyncLocalStorage } from 'node:async_hooks'
import { unstable_cache } from 'next/cache'

export const RETENTION_TAG = 'account-retention'
/** Start of each month's window: the 2nd, 03:20 UTC. */
export const START = { day: 2, hour: 3, minute: 20 }
/** Longest the cron waits for the job (the route's maxDuration is 60 s; the sender runs first). */
export const BUDGET_MS = 20000
/** Below this much time left in the tick, try again on a later tick instead. */
export const MIN_BUDGET_MS = 5000

const pad = (n) => String(n).padStart(2, '0')

/** The UTC month ('YYYY-MM') whose run may start at `nowMs`, or null before the 2nd 03:20 UTC of it. */
export function retentionMonth(nowMs) {
  const d = new Date(nowMs)
  const y = d.getUTCFullYear(), m = d.getUTCMonth()
  if (nowMs < Date.UTC(y, m, START.day, START.hour, START.minute)) return null
  return `${y}-${pad(m + 1)}`
}

/** Postgres "undefined column / table": migration 010 (or 006) not applied yet. */
const missingSchema = (e) => e?.code === '42703' || e?.code === '42P01'

class TimedOut extends Error {}

function timebox(p, ms) {
  let t
  return Promise.race([p, new Promise((_, rej) => { t = setTimeout(() => rej(new TimedOut(`timed out after ${ms} ms`)), ms) })]).finally(() => clearTimeout(t))
}

/**
 * One chance to run this month's job. deps:
 *   now (ms), run() → stats, budgetMs: time left for it in this tick,
 *   store: { getMonth(key) → record or undefined (reads only), setMonth(key, record) (write once),
 *            day(key, compute) (write once: the stored value, computing it on a miss) }.
 * The three store calls are made one after another, never one inside another: Next.js skips the
 * cache read of an unstable_cache called inside another one's callback.
 * Never throws. Returns { status, month?, stats? } with status:
 *   'not-yet' (before the 2nd 03:20 UTC; nothing read), 'done' (already ran this month), 'ran',
 *   'claimed' (another call tried today), 'no-time', 'no-schema', 'failed', 'timeout'.
 * A 'timeout' stops the wait, not the job: it goes on in the background until it ends or the
 * function is stopped (maxDuration), and the day claim keeps a second start off until tomorrow.
 */
export async function monthlyRetention({ now = Date.now(), store, run, budgetMs = BUDGET_MS, log = console }) {
  const month = retentionMonth(now)
  if (!month) return { status: 'not-yet' }
  if (budgetMs < MIN_BUDGET_MS) return { status: 'no-time', month }
  const me = randomUUID()
  const at = new Date(now).toISOString()
  try {
    if (await store.getMonth(month)) return { status: 'done', month }
    const claim = await store.day(at.slice(0, 10), async () => ({ by: me }))
    if (claim?.by !== me) return { status: 'claimed', month }
    let stats = null, rec
    try {
      stats = await timebox(Promise.resolve().then(run), budgetMs)
      rec = { month, by: me, at, mode: stats?.mode ?? null }
    } catch (e) {
      if (!missingSchema(e)) throw e
      rec = { month, by: me, at, skipped: 'no-schema' }
    }
    await store.setMonth(month, rec)
    if (rec.skipped) {
      log.warn('account retention skipped: the accounts tables are not migrated (neon/migrations/010); next try next month')
      return { status: 'no-schema', month }
    }
    log.log('account retention', JSON.stringify({ by: 'cron', month, ...stats }))
    return { status: 'ran', month, stats }
  } catch (e) {
    const status = e instanceof TimedOut ? 'timeout' : 'failed'
    log.error(`account retention ${status} (retried tomorrow)`, e?.message)
    return { status, month }
  }
}

// Production store: two unstable_cache functions that never expire on their own. As in
// lib/push/wake.js, the cached callbacks are fixed functions and this call's work reaches them
// through AsyncLocalStorage. A callback that throws writes nothing: getMonth reads the month marker
// with a callback that throws Miss, so a miss stays a miss until setMonth writes it.
const work = new AsyncLocalStorage()
const cachedMonth = unstable_cache(async (_month) => work.getStore().month(), ['account-retention', 'month', 'v1'], { tags: [RETENTION_TAG] })
const cachedDay = unstable_cache(async (_day) => work.getStore().day(), ['account-retention', 'day', 'v1'], { tags: [RETENTION_TAG] })
class Miss extends Error {}
const miss = () => { throw new Miss() }

export function retentionStore() {
  return {
    getMonth: (key) => work.run({ month: miss }, () => cachedMonth(key)).catch((e) => { if (e instanceof Miss) return undefined; throw e }),
    setMonth: (key, record) => work.run({ month: () => record }, () => cachedMonth(key)),
    day: (key, compute) => work.run({ day: compute }, () => cachedDay(key)),
  }
}

/**
 * Same semantics in memory (tests), including Next.js's rule that an unstable_cache called inside
 * another one's callback skips its read (it computes, and writes). lose(): the cache forgets
 * everything, as an eviction would.
 */
export function memoryRetentionStore() {
  const m = new Map()
  const inside = new AsyncLocalStorage()
  const once = async (k, compute) => {
    if (!inside.getStore() && m.has(k)) return m.get(k)
    const v = await inside.run(true, compute)
    m.set(k, v)
    return v
  }
  return {
    entries: m,
    getMonth: (key) => once(`month:${key}`, miss).catch((e) => { if (e instanceof Miss) return undefined; throw e }),
    setMonth: (key, record) => once(`month:${key}`, () => record),
    day: (key, compute) => once(`day:${key}`, compute),
    lose() { m.clear() },
  }
}
