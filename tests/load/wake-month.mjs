// Database wake-hours over a simulated month, before and after the sleep gate (lib/push/wake.js),
// with the real sender (sendDue) against a local Postgres and a simulated clock.
//
//   LOAD_PG=... PG_MODULE_DIR=... node --import ./tests/alias.mjs tests/load/wake-month.mjs --n 1,10,100,1000 [--days 30] [--max-age 60,120,180]
//
// Model of the Neon compute (free plan, 0.25 CU): it is awake from a query until 5 minutes after the
// last one (scale to zero after 5 idle minutes), so awake time = the union of [t, t + 5 min] over
// every moment t that queried it. "Before": every 5-minute tick queried it (retention + claim), so it
// never suspended. "After": a tick queries only when the gate says so (a reminder due, a cached state
// older than MAX_AGE, or the first tick after a write invalidated).
// The audience is tests/load/lib/seed.mjs (reminder times bunched at 07:30 India, sky 08:15, some
// week / mantra / log, 15 % abroad). People open the app on most days (markSeen) and 2 % change
// their reminders each day (saveSubscription, which invalidates). Those user requests wake the
// database too; they are reported apart ("users") and together with the reminder system ("all").
import { prepareDb, pgUrl, shim } from './lib/pg.mjs'
import { seed, prng } from './lib/seed.mjs'

const args = process.argv.slice(2)
const opt = (name, def) => { const i = args.indexOf(`--${name}`); return i < 0 ? def : args[i + 1] }
const NS = String(opt('n', '1,10,100,1000')).split(',').map(Number)
const DAYS = Number(opt('days', 30))
const AGES = String(opt('max-age', '180')).split(',').map((m) => Number(m) * 60000)
const DB = opt('db', 'wake_month_db')
const MIN = 60000
const TICK = 5 * MIN
const SUSPEND = 5 * MIN
const T0 = Date.UTC(2027, 1, 1, 0, 0) - 330 * MIN // 1 Feb 2027 00:00 India

const S = await import('../../lib/push/server.js')
const W = await import('../../lib/push/wake.js')
S.__setSender(async () => {})

/** Hours of awake time for sorted moments `ts` (ms), each keeping the compute up for SUSPEND. */
function awakeHours(ts) {
  const s = [...ts].sort((a, b) => a - b)
  let total = 0, start = null, end = null
  for (const t of s) {
    if (start == null || t > end) { if (start != null) total += end - start; start = t; end = t + SUSPEND }
    else end = Math.max(end, t + SUSPEND)
  }
  if (start != null) total += end - start
  return total / 3600000
}
const wakeCount = (ts) => { const s = [...ts].sort((a, b) => a - b); let n = 0, end = -Infinity; for (const t of s) { if (t > end) n++; end = Math.max(end, t + SUSPEND) } return n }

async function runOne(n, maxAgeMs, seedValue = 1) {
  await prepareDb(DB, { reset: true })
  const sql = shim(pgUrl(DB), { max: 6 })
  S.__setDb(sql)
  const { devices } = await seed(sql, { n, t0: T0, seedValue })
  const subs = await sql`SELECT s.endpoint, s.p256dh, s.auth, s.locale, s.tz, s.quiet_start, s.quiet_end,
      array_agg(r.kind) AS kinds, array_agg(r.local_time) AS times
    FROM push_subscriptions s JOIN push_reminders r ON r.subscription_id = s.id GROUP BY s.id`
  let store = W.memoryStore()
  W.__setInvalidate(() => store.reset())
  const r = prng(seedValue * 97 + n)
  // User events for the whole month: app opens (most days, 07:00–23:00 local ≈ India) and settings changes.
  const events = []
  for (const s of subs) {
    const engaged = r() // some open daily, some rarely
    for (let d = 0; d < DAYS; d++) {
      if (r() < 0.15 + 0.75 * engaged) events.push({ t: T0 + d * 1440 * MIN + (7 * 60 + r() * 16 * 60) * MIN, kind: 'open', s })
      if (r() < 0.02) events.push({ t: T0 + d * 1440 * MIN + (8 * 60 + r() * 14 * 60) * MIN, kind: 'save', s })
    }
  }
  events.sort((a, b) => a.t - b.t)
  const cronTouch = [], userTouch = []
  const stats = { ticks: 0, ran: 0, due: 0, maxAge: 0, rootReads: 0, sent: 0, stale: 0, graced: 0 }
  let ei = 0
  const end = T0 + DAYS * 1440 * MIN
  for (let t = T0; t < end; t += TICK) {
    // User events up to this tick.
    while (ei < events.length && events[ei].t <= t) {
      const e = events[ei++]
      if (e.kind === 'open') await S.markSeen(e.s.endpoint, e.t)
      else {
        const reminders = e.s.kinds.map((k, i) => ({ kind: k, time: e.s.times[i] }))
        await S.saveSubscription({ endpoint: e.s.endpoint, p256dh: e.s.p256dh, auth: e.s.auth, locale: e.s.locale, tz: e.s.tz, reminders, quiet: e.s.quiet_start ? { start: e.s.quiet_start, end: e.s.quiet_end } : null }, e.t)
      }
      userTouch.push(e.t)
    }
    const before = sql.stats.queries
    const g = await W.runGate({ store, now: t, clock: () => t, maxAgeMs, lookup: () => W.earliestDue(sql), tick: (grace) => S.sendDue(t, { grace }) })
    stats.ticks++
    if (sql.stats.queries > before) cronTouch.push(t)
    if (g.ran) {
      stats.ran++
      if (g.reason === 'max-age') stats.maxAge++; else stats.due++
      stats.sent += g.stats.sent; stats.stale += g.stats.reasons.stale || 0; stats.graced += g.stats.graced
    } else if (sql.stats.queries > before) stats.rootReads++
  }
  await sql.end()
  const beforeTicks = Array.from({ length: stats.ticks }, (_, i) => T0 + i * TICK)
  return {
    n: devices, maxAgeMin: maxAgeMs / MIN, days: DAYS, ...stats,
    hours: {
      before: +awakeHours(beforeTicks).toFixed(1),
      cron: +awakeHours(cronTouch).toFixed(1),
      users: +awakeHours(userTouch).toFixed(1),
      all: +awakeHours([...cronTouch, ...userTouch]).toFixed(1),
      beforeAll: +awakeHours([...beforeTicks, ...userTouch]).toFixed(1),
    },
    wakes: { cron: wakeCount(cronTouch), users: wakeCount(userTouch), all: wakeCount([...cronTouch, ...userTouch]) },
    userEvents: events.length,
  }
}

const out = []
console.log(`# database awake hours over ${DAYS} days (5-minute ticks, compute suspends after 5 idle minutes)`)
console.log('| subscribers | MAX_AGE | ticks | sender runs (due / max-age) | root reads | sent | stale | reminder system: before → after (h) | cold starts (after) | users alone (h) | all: before → after (h) | CU-h at 0.25 CU (all, after) |')
console.log('|---|---|---|---|---|---|---|---|---|---|---|---|')
for (const n of NS) for (const age of AGES) {
  const x = await runOne(n, age)
  out.push(x)
  console.log(`| ${x.n} | ${x.maxAgeMin} min | ${x.ticks} | ${x.ran} (${x.due} / ${x.maxAge}) | ${x.rootReads} | ${x.sent} | ${x.stale} | ${x.hours.before} → ${x.hours.cron} | ${x.wakes.cron} | ${x.hours.users} | ${x.hours.beforeAll} → ${x.hours.all} | ${(x.hours.all * 0.25).toFixed(1)} |`)
}
if (opt('out', null)) (await import('node:fs')).writeFileSync(opt('out'), JSON.stringify(out, null, 2))
