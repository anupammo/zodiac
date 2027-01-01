// The sleep gate (lib/push/wake.js) with the real sender (lib/push/server.js sendDue) against a
// local Postgres, on a simulated clock. Proves: (1) an idle tick makes zero database queries
// (counted by the client and by pg_stat_statements), (2) a reminder is sent by the same tick as
// without the gate, (3) the write paths invalidate, (4) a lost invalidation only delays, within
// MAX_AGE_MS + one tick, and the reminder is not dropped as stale. Needs a scratch Postgres 16 with
// pg_stat_statements preloaded (shared_preload_libraries); the database `wake_db` is dropped and
// recreated. Run:
//   LOAD_PG='postgresql://postgres@localhost/postgres?host=/tmp&port=55432' PG_MODULE_DIR=<dir with pg> \
//     node --import ./tests/alias.mjs --test tests/db/wake.test.mjs
import assert from 'node:assert/strict'
import { test, after, before } from 'node:test'
import { prepareDb, pgUrl, shim } from '../load/lib/pg.mjs'

const DB = process.env.WAKE_DB || 'wake_db'
await prepareDb(DB, { reset: true })
const sql = shim(pgUrl(DB), { max: 4 })
const S = await import('@/lib/push/server.js')
const W = await import('@/lib/push/wake.js')
S.__setDb(sql)
const sent = []
S.__setSender(async (sub, payload) => { sent.push({ endpoint: sub.endpoint, kind: JSON.parse(payload).kind, at: clock }) })
after(() => sql.end())

const MIN = 60000
const T0 = Date.UTC(2027, 0, 4, 0, 0) // Monday 05:30 India
let clock = T0
let store = W.memoryStore()
const invalidations = []
W.__setInvalidate((reason) => { invalidations.push(reason); store.reset() })

const statsReady = (async () => {
  await sql.raw('CREATE EXTENSION IF NOT EXISTS pg_stat_statements')
})()
/** Statements the server ran in this database since the last reset (pg_stat_statements; the probes themselves excluded). */
async function pgCalls() {
  const r = await sql.raw(`SELECT coalesce(sum(calls), 0)::int AS n FROM pg_stat_statements s JOIN pg_database d ON d.oid = s.dbid
    WHERE d.datname = current_database() AND s.query NOT ILIKE '%pg_stat_statements%'`)
  return r.rows[0].n
}
const pgReset = () => sql.raw('SELECT pg_stat_statements_reset()')

const tick = (now, extra = {}) => (clock = now, W.runGate({
  store, now, clock: () => now,
  lookup: () => W.earliestDue(sql),
  tick: (grace) => S.sendDue(now, { grace, budgetMs: 20000 }),
  ...extra,
}))

const sub = (name, reminders, tz = 'Asia/Kolkata') => ({
  endpoint: `https://push.test.invalid/${name}`, p256dh: 'p'.repeat(87), auth: 'a'.repeat(22), locale: 'en', tz, reminders, quiet: null,
})
const nextAtOf = async (name, kind) => {
  const [r] = await sql`SELECT r.next_at FROM push_reminders r JOIN push_subscriptions s ON s.id = r.subscription_id WHERE s.endpoint = ${'https://push.test.invalid/' + name} AND r.kind = ${kind}`
  return r ? new Date(r.next_at).getTime() : null
}
const firstTickAtOrAfter = (ms) => Math.ceil(ms / (5 * MIN)) * 5 * MIN

before(async () => {
  await statsReady
  await sql`DELETE FROM push_subscriptions`
  await S.saveSubscription(sub('a', [{ kind: 'morning', time: '07:30' }, { kind: 'sky', time: '08:15' }]), T0)
})

test('(1) idle ticks make zero database queries (client count and pg_stat_statements)', async () => {
  store = W.memoryStore()
  const r0 = await tick(T0)
  assert.equal(r0.ran, false)
  const morning = await nextAtOf('a', 'morning')
  assert.equal(r0.state.at, new Date(morning).toISOString())
  sql.resetStats(); await pgReset()
  let idle = 0
  for (let t = T0 + 5 * MIN; t < morning; t += 5 * MIN) {
    const r = await tick(t)
    assert.equal(r.ran, false, new Date(t).toISOString())
    idle++
  }
  assert.ok(idle >= 23, `idle ticks ${idle}`)
  assert.equal(sql.stats.queries, 0, 'client-side queries during idle ticks')
  assert.equal(await pgCalls(), 0, 'statements seen by Postgres during idle ticks')
})

test('(2) the reminder goes out in the same tick as without the gate, and the gate learns the next time', async () => {
  const morning = await nextAtOf('a', 'morning')
  const sky = await nextAtOf('a', 'sky')
  sent.length = 0
  const runs = []
  for (let t = firstTickAtOrAfter(morning) - 10 * MIN; t <= firstTickAtOrAfter(sky) + 10 * MIN; t += 5 * MIN) {
    sql.resetStats()
    const r = await tick(t)
    if (r.ran) runs.push({ t, q: sql.stats.queries, stats: r.stats })
    else assert.equal(sql.stats.queries, 0)
  }
  const mornings = sent.filter((s) => s.kind === 'morning')
  assert.equal(mornings.length, 1)
  assert.equal(mornings[0].at, firstTickAtOrAfter(morning), 'morning sent at the first tick at or after next_at')
  // The sky row runs at its time (Monday 4 Jan 2027 has no sky event, so it is skipped as "none", as before).
  assert.deepEqual(runs.map((r) => r.t), [firstTickAtOrAfter(morning), firstTickAtOrAfter(sky)])
  // After the sky run, next is tomorrow's morning.
  const after = await tick(firstTickAtOrAfter(sky) + 15 * MIN)
  assert.equal(after.ran, false)
  assert.equal(after.state.at, new Date(await nextAtOf('a', 'morning')).toISOString())
  assert.ok(new Date(after.state.at).getTime() > T0 + 20 * 60 * MIN)
})

test('(3) write paths invalidate: subscribe and wake-from-asleep do; a normal open, sign, pause, delete do not need to', async () => {
  invalidations.length = 0
  const t = T0 + 4 * 60 * MIN // 09:30 India
  // Subscribe (also what the move page and the sign panel call) → invalidates.
  await S.saveSubscription(sub('b', [{ kind: 'log', time: '09:42' }]), t)
  assert.deepEqual(invalidations, ['subscribe'])
  // The next tick reads the database and sees 09:42 (+ jitter).
  sql.resetStats()
  const r = await tick(t + 5 * MIN)
  assert.equal(r.ran, false)
  assert.ok(sql.stats.queries >= 1)
  assert.equal(r.state.at, new Date(await nextAtOf('b', 'log')).toISOString())
  // Sent on time.
  sent.length = 0
  const logAt = await nextAtOf('b', 'log')
  for (let x = t + 10 * MIN; x <= t + 30 * MIN; x += 5 * MIN) await tick(x)
  assert.deepEqual(sent.map((s) => [s.kind, s.at]), [['log', firstTickAtOrAfter(logAt)]])

  // markSeen on an ordinary open: next_at untouched, no invalidation.
  invalidations.length = 0
  await S.markSeen('https://push.test.invalid/a', t)
  assert.deepEqual(invalidations, [])
  // markSeen of a device asleep (45+ days): its parked reminders come back → invalidates.
  await sql`UPDATE push_subscriptions SET last_open_at = ${new Date(t - 50 * 86400000).toISOString()} WHERE endpoint = 'https://push.test.invalid/b'`
  await sql`UPDATE push_reminders r SET next_at = ${new Date(t + 6 * 86400000).toISOString()} FROM push_subscriptions s WHERE s.id = r.subscription_id AND s.endpoint = 'https://push.test.invalid/b'`
  await S.markSeen('https://push.test.invalid/b', t)
  assert.deepEqual(invalidations, ['awake'])
  assert.ok(await nextAtOf('b', 'log') < t + 86400000)
  // Neutral writes (tests/unit/pushwake-writes.test.mjs lists why).
  invalidations.length = 0
  await S.setSign('https://push.test.invalid/a', 'leo')
  await S.setPause('https://push.test.invalid/a', new Date(t + 3600000))
  await S.setPause('https://push.test.invalid/a', null)
  await S.deleteSubscription('https://push.test.invalid/nobody')
  assert.deepEqual(invalidations, [])
})

test('(4) a lost invalidation delays within MAX_AGE_MS + one tick, and the reminder is not dropped', async () => {
  await sql`DELETE FROM push_subscriptions`
  sent.length = 0
  store = W.memoryStore()
  const t = T0 + 24 * 60 * MIN // Tuesday 05:30 India
  await S.saveSubscription(sub('c', [{ kind: 'morning', time: '07:30' }]), t - 60 * MIN)
  const r0 = await tick(t) // the gate reads the database at t (next: today's 07:30)
  assert.equal(r0.ran, false)
  const readAt = new Date(r0.state.computedAt).getTime()
  // A new device turns on a 05:40 reminder; its invalidation never arrives.
  store.loseResets(1)
  await S.saveSubscription(sub('d', [{ kind: 'mantra', time: '05:40' }]), t + 1 * MIN)
  assert.equal(store.lost, 1)
  const due = await nextAtOf('d', 'mantra')
  assert.ok(due < t + 20 * MIN)
  let mantra = null, graced = 0
  for (let x = t + 5 * MIN; x <= t + 5 * 60 * MIN && !mantra; x += 5 * MIN) {
    const r = await tick(x)
    if (r.ran) graced += r.stats.graced
    mantra = sent.find((s) => s.kind === 'mantra') || null
  }
  assert.ok(mantra, 'the mantra reminder went out')
  const delay = mantra.at - due
  assert.ok(mantra.at - readAt <= W.MAX_AGE_MS + W.TICK_MS, `sent ${(mantra.at - readAt) / MIN} min after the gate last read the database`)
  assert.ok(delay > 30 * MIN, 'this case is past the normal 30-minute window…')
  assert.ok(graced >= 1, '…and went out because of the grace window')
  // The 07:30 morning of c was not delayed: the gate's own next wake was correct for it.
  const morning = sent.find((s) => s.kind === 'morning')
  assert.ok(morning, 'morning sent')
  assert.ok(morning.at - (await nextAtOf('c', 'morning') - 86400000) <= 5 * MIN + 1000)
})

test('(5) a lost invalidation, then another device saves (a good invalidation): the held reminder still goes out', async () => {
  for (const drop of ['save', 'force']) {
    await sql`DELETE FROM push_subscriptions`
    sent.length = 0
    store = W.memoryStore()
    const t = T0 + (drop === 'save' ? 2 : 3) * 24 * 60 * MIN // 05:30 India
    await S.saveSubscription(sub('early', [{ kind: 'morning', time: '09:00' }]), t - 60 * MIN)
    assert.equal((await tick(t)).ran, false) // root read at t, next wake 09:00
    store.loseResets(1)
    await S.saveSubscription(sub('victim', [{ kind: 'morning', time: '06:00' }]), t + 2 * MIN) // lost
    let victim = null, graced = 0
    for (let x = t + 5 * MIN; x <= t + 5 * 60 * MIN && !victim; x += 5 * MIN) {
      if (x === t + 90 * MIN) {
        if (drop === 'save') await S.saveSubscription(sub('other', [{ kind: 'morning', time: '10:30' }]), x) // invalidates
        else { const r = await tick(x, { force: true }); graced += r.stats.graced; victim = sent.find((s) => s.endpoint.endsWith('/victim')); continue }
      }
      const r = await tick(x)
      if (r.ran) graced += r.stats.graced
      victim = sent.find((s) => s.endpoint.endsWith('/victim')) || null
    }
    assert.ok(victim, `${drop}: the held 06:00 morning went out`)
    assert.ok(graced >= 1, `${drop}: through the grace window`)
    assert.ok(victim.at <= t + 95 * MIN, `${drop}: sent at the first tick after the drop (${(victim.at - t) / MIN} min)`)
  }
})

// ── Monthly account retention on the push cron (lib/account/monthly.js, app/api/push/cron/route.js) ──
const M = await import('@/lib/account/monthly.js')
const R = await import('@/lib/account/retention.js')
const A = await import('@/lib/account/server.js')
A.__setDb(sql)
/** What the cron route does: the gate, then (only if the tick queried anyway) the monthly job. */
async function cronTick(now, rstore, run = () => R.runRetention({ config: R.retentionConfig({}, {}), sender: R.pickSender(), sql })) {
  let queried = false
  clock = now
  const r = await W.runGate({
    store, now, clock: () => now,
    lookup: () => { queried = true; return W.earliestDue(sql) },
    tick: (grace) => { queried = true; return S.sendDue(now, { grace, budgetMs: 20000 }) },
  })
  const retention = queried ? (await M.monthlyRetention({ now, store: rstore, run, log: { log() {}, warn() {}, error() {} } })).status : undefined
  return { ...r, queried, retention }
}
const usersCalls = async () => {
  const r = await sql.raw(`SELECT coalesce(sum(calls), 0)::int AS n FROM pg_stat_statements s JOIN pg_database d ON d.oid = s.dbid
    WHERE d.datname = current_database() AND s.query ILIKE '%FROM users%' AND s.query NOT ILIKE '%pg_stat_statements%'`)
  return r.rows[0].n
}

test('(6) monthly retention rides a tick that queried anyway: once a month, from the 2nd 03:20 UTC; idle ticks stay at zero queries', async () => {
  await sql`DELETE FROM push_subscriptions`
  await sql`DELETE FROM users`
  store = W.memoryStore()
  const rstore = M.memoryRetentionStore()
  const t = Date.UTC(2027, 1, 1, 0, 0) // Mon 1 Feb 2027 00:00 UTC (05:30 India)
  await S.saveSubscription(sub('m', [{ kind: 'morning', time: '07:30' }]), t - 60 * MIN)
  const start = Date.UTC(2027, 1, 2, 3, 20)
  let ran = []
  let idleQueries = 0, idleTicks = 0, idlePg = 0
  for (let x = t; x <= Date.UTC(2027, 1, 3, 12, 0); x += 5 * MIN) {
    sql.resetStats(); await pgReset()
    const r = await cronTick(x, rstore)
    if (!r.queried) {
      idleTicks++
      idleQueries += sql.stats.queries
      idlePg += await pgCalls()
      assert.equal(r.retention, undefined)
    }
    if (r.retention === 'ran') ran.push(x)
    if (x < start) assert.ok(r.retention === undefined || r.retention === 'not-yet', new Date(x).toISOString())
  }
  assert.ok(idleTicks > 300, `idle ticks ${idleTicks}`)
  assert.equal(idleQueries, 0, 'client-side queries on idle ticks')
  assert.equal(idlePg, 0, 'statements seen by Postgres on idle ticks')
  assert.equal(ran.length, 1, `runs: ${ran.map((x) => new Date(x).toISOString())}`)
  assert.ok(ran[0] >= start && ran[0] <= start + W.MAX_AGE_MS + W.TICK_MS, `ran at ${new Date(ran[0]).toISOString()}`)

  // Later in the month: a tick that runs the sender finds the marker (no users query); idle ticks still make none.
  const later = Date.UTC(2027, 1, 20, 0, 0)
  await pgReset()
  let sawDone = false
  for (let x = later; x <= later + 6 * 60 * MIN; x += 5 * MIN) {
    sql.resetStats()
    const r = await cronTick(x, rstore)
    if (!r.queried) assert.equal(sql.stats.queries, 0)
    if (r.retention === 'done') sawDone = true
    assert.notEqual(r.retention, 'ran')
  }
  assert.ok(sawDone)
  assert.equal(await usersCalls(), 0, 'no retention query after this month\'s run')

  // Next month: runs again once.
  ran = []
  for (let x = Date.UTC(2027, 2, 1, 0, 0); x <= Date.UTC(2027, 2, 2, 12, 0); x += 5 * MIN) {
    const r = await cronTick(x, rstore)
    if (r.retention === 'ran') ran.push(x)
  }
  assert.equal(ran.length, 1)
  assert.ok(ran[0] >= Date.UTC(2027, 2, 2, 3, 20))
})

test('(7) a rerun after the month marker is lost is harmless (enforce, email sender): no second notice, no early delete', async () => {
  await sql`DELETE FROM push_subscriptions`
  await sql`DELETE FROM user_data`
  await sql`DELETE FROM users`
  await sql`INSERT INTO users (google_sub, email, name, last_seen) VALUES ('test:old', 'old@example.test', 'Old', now() - interval '3 years' + interval '10 days')`
  await sql`INSERT INTO users (google_sub, email, name, last_seen) VALUES ('test:gone', 'gone@example.test', 'Gone', now() - interval '3 years' - interval '40 days')`
  const mails = []
  const sender = { channel: 'email', async send(list) { for (const u of list) mails.push(u.email); return new Set(list.map((u) => u.id)) } }
  const run = () => R.runRetention({ config: R.retentionConfig({ ACCOUNT_RETENTION_MODE: 'enforce' }, {}), sender, sql })
  const rstore = M.memoryRetentionStore()
  const quiet = { log() {}, warn() {}, error() {} }
  const now = Date.UTC(2027, 3, 2, 4, 0)
  assert.equal((await M.monthlyRetention({ now, store: rstore, run, log: quiet })).status, 'ran')
  assert.deepEqual(mails.sort(), ['gone@example.test', 'old@example.test'])
  rstore.lose() // the Data Cache forgets the marker
  assert.equal((await M.monthlyRetention({ now: now + 24 * 3600000, store: rstore, run, log: quiet })).status, 'ran')
  assert.equal(mails.length, 2, 'no second notice')
  const [{ n }] = await sql`SELECT count(*)::int AS n FROM users`
  assert.equal(n, 2, 'nothing deleted: the notices are not 30 days old')
})
