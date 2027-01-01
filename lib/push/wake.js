// The sleep gate in front of the reminder sender (docs/PUSH.md "Sleep gate").
//
// The Neon trigger calls /api/push/cron every 5 minutes. Most of those ticks have nothing to send,
// and Neon's free compute only suspends after 5 minutes without a query, so a tick that queried the
// database every time kept it awake around the clock. The gate remembers, in the Next.js Data Cache
// (Vercel Data Cache in production, .next/cache locally) and never in the database, the earliest
// `next_at` over push_reminders: the next time the sender has anything to do. A tick before that
// time answers from the cache alone; a tick at or after it runs sendDue() and records the new earliest
// time, read while the database is awake anyway.
//
// How the state is kept: the Data Cache writes an entry once per key (until its tag is revalidated),
// so the state is a chain of entries, each written once:
//   root               = { id, at, computedAt }       read from the database on a cache miss
//   link(prev.id, ...) = the state after the tick that ran because `prev` was due
// A tick walks root → link → link … to the newest state. A hit means that tick already ran; a miss
// runs it (sendDue inside the cached function: it runs once per state, and twice only when two
// cron calls race, which sendDue already tolerates: FOR UPDATE SKIP LOCKED plus compare-and-set).
// Every write that can make a reminder due sooner calls scheduleChanged() (revalidateTag), which
// drops the whole chain; the next tick reads a new root from the database.
//
// Safety net: a state older than MAX_AGE_MS counts as due even when its `at` is ahead, so a missed
// invalidation (a lost revalidateTag, or a tick that read the database just before a write and
// stored its state just after the write's invalidation) delays a reminder by at most
// MAX_AGE_MS + one tick. It never drops one: the sender lets such a reminder through up to
// GRACE_STALE_MS late instead of the usual 30 minutes (graceFor / `staleMs` in ./policy.js).
// The longer window does not depend on the stale state surviving: when the chain is dropped (another
// device's write, ?force=1, a manual cache purge) before the safety net fires, the fresh root finds the
// held row already overdue, and a run from a root (or a forced/missing run) graces every row due in the
// MAX_AGE_MS + TICK_MS + GRACE_SLACK_MS before it (rootGrace).
import { randomUUID } from 'node:crypto'
import { AsyncLocalStorage } from 'node:async_hooks'
import { unstable_cache, revalidateTag } from 'next/cache'

const MIN = 60000
export const WAKE_TAG = 'push-next'
/** A state this old is looked at again (the database is read once) even if nothing is due. */
export const MAX_AGE_MS = 3 * 60 * MIN
/** Cron period (the Neon trigger). Only used for bounds and docs; the gate never waits for a tick. */
export const TICK_MS = 5 * MIN
/** How late a reminder that a stale gate held back may still go out (30 min → this). */
export const GRACE_STALE_MS = MAX_AGE_MS + TICK_MS + 30 * MIN
/** A reminder written up to this long before a state was computed may still have been missed by it (jitter is ≤ 240 s). */
export const GRACE_SLACK_MS = 5 * MIN
/** After a tick has run, start a fresh chain once it is this long (the database is awake then anyway). */
export const RESET_AFTER = 8
/** Never walk further than this (a chain that long means resets are failing): run a tick and reset. */
export const WALK_MAX = 48

const msOf = (v) => (v == null || v === '' ? null : typeof v === 'number' ? v : new Date(v).getTime())

/** A gate state: the earliest `next_at` (ISO or null when there are no reminders) and when it was read. */
export function wakeState(at, computedAt) {
  const a = msOf(at)
  return { v: 1, id: randomUUID(), at: a == null || Number.isNaN(a) ? null : new Date(a).toISOString(), computedAt: new Date(msOf(computedAt)).toISOString() }
}

/** Does the sender have to run at `now` for this state? 'due' (a reminder is due), 'max-age' (safety net), or null (sleep). */
export function gate(state, now, maxAgeMs = MAX_AGE_MS) {
  if (!state || typeof state !== 'object' || !state.id || msOf(state.computedAt) == null) return 'missing'
  const at = msOf(state.at)
  if (at != null && at <= now) return 'due'
  if (now - msOf(state.computedAt) >= maxAgeMs) return 'max-age'
  return null
}

/**
 * The late window for the rows of a tick that ran because of `prev` (the state that was due):
 * a row due earlier than `prev.at`, but not before `prev` was read (less the jitter slack), was written
 * after that read and was held back by a stale gate, so it may go out up to GRACE_STALE_MS late.
 * Returns { since, before } in ms, or null. Runs from a root, forced or broken runs use rootGrace() instead.
 */
export function graceFor(prev) {
  if (!prev || msOf(prev.computedAt) == null) return null
  return { since: msOf(prev.computedAt) - GRACE_SLACK_MS, before: msOf(prev.at) }
}
/** How far back a state that was dropped (and so can no longer be asked) may have held rows back. */
export const GRACE_LOOKBACK_MS = MAX_AGE_MS + TICK_MS + GRACE_SLACK_MS

/**
 * The late window for a run that has no trustworthy previous state to go by: the first run from a fresh
 * root, a forced run, a run after a broken entry or a runaway chain. Whatever chain came before was
 * dropped (an invalidation, a purge, ?force=1), and while it lived it may have held back a reminder for
 * up to MAX_AGE_MS; that row is overdue now. So every row due in the GRACE_LOOKBACK_MS before `at`
 * (when the root was read, or now) may go out up to GRACE_STALE_MS late. For a root, rows due after
 * it was read (and before its `at`, when that is ahead) keep the usual rule of graceFor().
 * The cost: after a cron or database outage that ends with a fresh root, reminders up to
 * GRACE_STALE_MS late are sent instead of dropped (quiet hours and the local day are still checked at
 * send time, in ./policy.js).
 */
export function rootGrace(state, nowMs) {
  const c = msOf(state?.computedAt) ?? nowMs
  const at = msOf(state?.at)
  return { since: c - GRACE_LOOKBACK_MS, before: at != null && at > c ? at : c }
}

/** The stale limit for one due row (undefined = the normal 30 minutes). */
export function staleLimitFor(grace, dueMs) {
  if (!grace || dueMs == null) return undefined
  if (dueMs >= grace.since && (grace.before == null || dueMs < grace.before)) return GRACE_STALE_MS
  return undefined
}

// ── Invalidation ─────────────────────────────────────────────────────────────
let invalidateHook = null
/** Tests: observe (or replace) invalidations. */
export function __setInvalidate(fn) { invalidateHook = fn }

/**
 * Something that can make a reminder due sooner was written (a new or changed reminder time, reminders
 * brought back from "asleep"). Drops the gate's cached state so the next tick reads the database.
 * Call it after the write has committed. Outside a Next.js request (scripts, tests) it is a no-op.
 */
export function scheduleChanged(reason = '') {
  if (invalidateHook) return invalidateHook(reason)
  try { revalidateTag(WAKE_TAG) } catch (e) {
    // No request store: a script or a test. Nothing is cached there either.
    if (!/static generation store missing|incrementalCache missing/i.test(String(e?.message))) console.error('push wake invalidate failed', e?.message)
  }
}

// ── The cron gate ────────────────────────────────────────────────────────────
/**
 * One cron call. deps:
 *   lookup(): earliest next_at over push_reminders (Date | ISO | null). One small query.
 *   tick(grace): runs sendDue with that late window; returns its stats.
 *   store: { root(compute), link(prev, compute), reset() } (nextStore() in production; tests pass a memory store).
 *   now: the clock (ms). force: run the sender whatever the gate says. maxAgeMs: only for the wake-hours simulation.
 * Returns { ran, reason, state, stats?, hops }.
 */
export async function runGate({ lookup, tick, store, now = Date.now(), force = false, clock = () => Date.now(), maxAgeMs = MAX_AGE_MS }) {
  if (force) {
    const stats = await tick(rootGrace(null, now))
    store.reset()
    return { ran: true, reason: 'forced', state: null, stats, hops: 0 }
  }
  let cur = await store.root(async () => wakeState(await lookup(), clock()))
  let hops = 0
  for (;;) {
    const reason = gate(cur, now, maxAgeMs)
    if (!reason) return { ran: false, reason: null, state: cur, hops }
    if (reason === 'missing' || hops >= WALK_MAX) {
      // A broken entry or a chain that never got reset: do the work without the cache and start over.
      const stats = await tick(rootGrace(null, now))
      store.reset()
      return { ran: true, reason: reason === 'missing' ? 'missing' : 'walk-max', state: wakeState(await lookup(), clock()), stats, hops }
    }
    let stats = null
    const fromRoot = hops === 0 // cur is the root: whatever chain came before it is gone
    const next = await store.link(cur, async (prev) => {
      stats = await tick(fromRoot ? rootGrace(prev, now) : graceFor(prev))
      return { ...wakeState(await lookup(), clock()), tick: { due: stats.due, sent: stats.sent } }
    })
    hops++
    if (stats) {
      // This call ran the sender. One run per call: if more is due already (a backlog), the next tick goes on.
      if (hops >= RESET_AFTER) store.reset()
      return { ran: true, reason, state: next, stats, hops }
    }
    cur = next
  }
}

// Production store: two unstable_cache functions, tagged WAKE_TAG, never expiring on their own (the
// MAX_AGE_MS check above is the expiry; unstable_cache's own `revalidate` would re-run a tick in the
// background). The cached callbacks are fixed functions (their source is part of the cache key); the
// work of this call reaches them through AsyncLocalStorage, so two calls on one instance never run
// each other's work.
//
// Self-hosted (`next start`, not Vercel): revalidateTag only marks the tag in this process's memory,
// while the entries stay on disk in .next/cache/fetch-cache. A restart would forget the mark and trust a
// root written before an invalidation. So there the root is keyed by a per-process boot id: one
// database read after each start. On Vercel the tag lives in Vercel's cache, and cold starts (which
// are frequent) must not wake the database, so the key is fixed.
const BOOT = process.env.VERCEL ? '' : randomUUID()
const work = new AsyncLocalStorage()
const cachedRoot = unstable_cache(async (_boot) => work.getStore().root(), ['push-wake', 'root', 'v1'], { tags: [WAKE_TAG] })
const cachedLink = unstable_cache(async (id, at, computedAt) => work.getStore().link({ id, at, computedAt }), ['push-wake', 'link', 'v1'], { tags: [WAKE_TAG] })

export function nextStore() {
  return {
    root: (compute) => work.run({ root: compute }, () => cachedRoot(BOOT)),
    link: (prev, compute) => work.run({ link: compute }, () => cachedLink(prev.id, prev.at, prev.computedAt)),
    reset: () => revalidateTag(WAKE_TAG),
  }
}

/** Earliest next_at over every reminder (uses push_reminders_next_at). */
export async function earliestDue(sql) {
  const [row] = await sql`SELECT min(next_at) AS at FROM push_reminders`
  return row?.at ?? null
}

/**
 * In-memory store with the same semantics as nextStore() (entries written once per key, reset drops
 * all). For tests and the wake-hours simulation. loseResets(n): the next n resets are lost, as a
 * revalidateTag that never arrived would be.
 */
export function memoryStore() {
  const m = new Map()
  let lose = 0
  const put = (k, v) => { m.set(k, v); return v }
  return {
    entries: m,
    resets: 0,
    lost: 0,
    async root(compute) { return m.has('root') ? m.get('root') : put('root', await compute()) },
    async link(prev, compute) {
      const k = `link:${prev.id}`
      return m.has(k) ? m.get(k) : put(k, await compute({ id: prev.id, at: prev.at, computedAt: prev.computedAt }))
    },
    reset() { if (lose > 0) { lose--; this.lost++; return } this.resets++; m.clear() },
    loseResets(n = 1) { lose += n },
  }
}
