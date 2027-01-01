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
//                   not on every tick, and two calls on one day do not both run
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

class Claimed extends Error {}
class TimedOut extends Error {}

function timebox(p, ms) {
  let t
  return Promise.race([p, new Promise((_, rej) => { t = setTimeout(() => rej(new TimedOut(`timed out after ${ms} ms`)), ms) })]).finally(() => clearTimeout(t))
}

/**
 * One chance to run this month's job. deps:
 *   now (ms), store ({ month(key, compute), day(key, compute) }: write-once), run() → stats,
 *   budgetMs: time left for it in this tick.
 * Never throws. Returns { status, month?, stats? } with status:
 *   'not-yet' (before the 2nd 03:20 UTC; nothing read), 'done' (already ran this month), 'ran',
 *   'claimed' (another call tried today), 'no-time', 'no-schema', 'failed', 'timeout'.
 */
export async function monthlyRetention({ now = Date.now(), store, run, budgetMs = BUDGET_MS, log = console }) {
  const month = retentionMonth(now)
  if (!month) return { status: 'not-yet' }
  if (budgetMs < MIN_BUDGET_MS) return { status: 'no-time', month }
  const me = randomUUID()
  let stats = null
  try {
    const rec = await store.month(month, async () => {
      const claim = await store.day(new Date(now).toISOString().slice(0, 10), async () => ({ by: me }))
      if (claim?.by !== me) throw new Claimed()
      try {
        stats = await timebox(Promise.resolve().then(run), budgetMs)
      } catch (e) {
        if (!missingSchema(e)) throw e
        return { month, by: me, at: new Date(now).toISOString(), skipped: 'no-schema' }
      }
      return { month, by: me, at: new Date(now).toISOString(), mode: stats?.mode ?? null }
    })
    if (rec?.by !== me) return { status: 'done', month }
    if (rec.skipped) {
      log.warn('account retention skipped: the accounts tables are not migrated (neon/migrations/010); next try next month')
      return { status: 'no-schema', month }
    }
    log.log('account retention', JSON.stringify({ by: 'cron', month, ...stats }))
    return { status: 'ran', month, stats }
  } catch (e) {
    if (e instanceof Claimed) return { status: 'claimed', month }
    const status = e instanceof TimedOut ? 'timeout' : 'failed'
    log.error(`account retention ${status} (retried tomorrow)`, e?.message)
    return { status, month }
  }
}

// Production store: two unstable_cache functions that never expire on their own. As in
// lib/push/wake.js, the cached callbacks are fixed functions and this call's work reaches them
// through AsyncLocalStorage. A callback that throws writes nothing, so a failed run leaves no month marker.
const work = new AsyncLocalStorage()
const cachedMonth = unstable_cache(async (_month) => work.getStore().month(), ['account-retention', 'month', 'v1'], { tags: [RETENTION_TAG] })
const cachedDay = unstable_cache(async (_day) => work.getStore().day(), ['account-retention', 'day', 'v1'], { tags: [RETENTION_TAG] })

export function retentionStore() {
  return {
    month: (key, compute) => work.run({ month: compute }, () => cachedMonth(key)),
    day: (key, compute) => work.run({ day: compute }, () => cachedDay(key)),
  }
}

/** Same semantics in memory (tests). lose(): the cache forgets everything, as an eviction would. */
export function memoryRetentionStore() {
  const m = new Map()
  const once = async (k, compute) => {
    if (m.has(k)) return m.get(k)
    const v = await compute()
    m.set(k, v)
    return v
  }
  return {
    entries: m,
    month: (key, compute) => once(`month:${key}`, compute),
    day: (key, compute) => once(`day:${key}`, compute),
    lose() { m.clear() },
  }
}
