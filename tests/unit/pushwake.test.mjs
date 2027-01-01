// The sleep gate in front of the reminder sender (lib/push/wake.js): a tick with nothing due does no
// database work, a due tick runs the sender once, writes invalidate, and a lost invalidation only
// delays within MAX_AGE_MS + one tick. The same logic against a real Postgres: tests/db/wake.test.mjs.
// Run: npm test
import assert from 'node:assert/strict'
import { test } from 'node:test'
const W = await import('@/lib/push/wake.js')
const { decide, STALE_MS } = await import('@/lib/push/policy.js')

const MIN = 60000
const T0 = Date.UTC(2027, 0, 4, 0, 0) // a Monday, 05:30 in India

/** A fake database: a list of next_at values; lookup() and tick() count as queries. */
function fakeDb(times) {
  const db = { times: [...times], lookups: 0, ticks: 0, sent: [] }
  db.lookup = async () => { db.lookups++; return db.times.length ? new Date(Math.min(...db.times)) : null }
  db.tickAt = (now) => async (grace) => {
    db.ticks++
    const due = db.times.filter((t) => t <= now)
    for (const t of due) {
      const limit = W.staleLimitFor(grace, t) ?? STALE_MS
      db.sent.push({ t, at: now, stale: now - t > limit })
    }
    db.times = db.times.filter((t) => t > now)
    return { due: due.length, sent: due.length }
  }
  return db
}
const call = (db, store, now) => W.runGate({ store, now, clock: () => now, lookup: db.lookup, tick: db.tickAt(now) })

test('gate: due when next_at has come, safety net after MAX_AGE_MS, asleep otherwise', () => {
  const s = W.wakeState(T0 + 60 * MIN, T0)
  assert.equal(W.gate(s, T0), null)
  assert.equal(W.gate(s, T0 + 59 * MIN), null)
  assert.equal(W.gate(s, T0 + 60 * MIN), 'due')
  const none = W.wakeState(null, T0)
  assert.equal(none.at, null)
  assert.equal(W.gate(none, T0 + W.MAX_AGE_MS - 1), null)
  assert.equal(W.gate(none, T0 + W.MAX_AGE_MS), 'max-age')
  assert.equal(W.gate(null, T0), 'missing')
  assert.equal(W.gate({ at: null }, T0), 'missing')
})

test('bounds: the safety net is shorter than the grace window, so a held-back reminder is delayed, never dropped', () => {
  assert.ok(W.MAX_AGE_MS >= 60 * MIN && W.MAX_AGE_MS <= 3 * 60 * MIN)
  // Worst case: written right after the state was read, due at once, seen by the first tick after MAX_AGE.
  const worstDelay = W.MAX_AGE_MS + W.TICK_MS + W.GRACE_SLACK_MS
  assert.ok(worstDelay < W.GRACE_STALE_MS, `${worstDelay} < ${W.GRACE_STALE_MS}`)
})

test('an idle tick reads only the cache: no lookup, no sender', async () => {
  const db = fakeDb([T0 + 120 * MIN])
  const store = W.memoryStore()
  const first = await call(db, store, T0)
  assert.equal(first.ran, false)
  assert.equal(db.lookups, 1) // the very first call reads the root from the database
  for (let t = T0 + 5 * MIN; t < T0 + 120 * MIN; t += 5 * MIN) {
    const r = await call(db, store, t)
    assert.equal(r.ran, false, new Date(t).toISOString())
    assert.equal(r.state.at, new Date(T0 + 120 * MIN).toISOString())
  }
  assert.equal(db.lookups, 1)
  assert.equal(db.ticks, 0)
})

test('a due reminder is sent by the first tick at or after its time, once', async () => {
  const due = T0 + 92 * MIN + 17000 // 07:02:17 India, jitter included
  const db = fakeDb([due, T0 + 24 * 60 * MIN])
  const store = W.memoryStore()
  const runs = []
  for (let t = T0; t <= T0 + 3 * 60 * MIN; t += 5 * MIN) {
    const r = await call(db, store, t)
    if (r.ran) runs.push(t)
  }
  assert.deepEqual(runs, [T0 + 95 * MIN]) // the 07:05 tick, as without the gate
  assert.deepEqual(db.sent.map((s) => s.at), [T0 + 95 * MIN])
  assert.equal(db.sent[0].stale, false)
  // After the run, the gate learned the next time (tomorrow) from the same session: no extra lookup per tick.
  assert.equal(db.lookups, 2)
})

test('a chain of cached states is walked without the database; a long chain is reset after a run', async () => {
  const times = Array.from({ length: 12 }, (_, i) => T0 + (i + 1) * 10 * MIN)
  const db = fakeDb(times)
  const store = W.memoryStore()
  let runs = 0
  for (let t = T0; t <= T0 + 130 * MIN; t += 5 * MIN) if ((await call(db, store, t)).ran) runs++
  assert.equal(runs, 12)
  assert.equal(db.sent.length, 12)
  assert.ok(store.resets >= 1, 'reset after RESET_AFTER runs')
  assert.ok(db.lookups <= runs + 1 + store.resets)
})

test('a write that invalidates: the next tick reads the database and sends the new reminder on time', async () => {
  const db = fakeDb([T0 + 600 * MIN])
  const store = W.memoryStore()
  await call(db, store, T0)
  await call(db, store, T0 + 5 * MIN)
  // Someone turns on a reminder due at T0 + 12 min.
  db.times.push(T0 + 12 * MIN)
  store.reset()
  const r10 = await call(db, store, T0 + 10 * MIN)
  assert.equal(r10.ran, false)
  assert.equal(r10.state.at, new Date(T0 + 12 * MIN).toISOString())
  const r15 = await call(db, store, T0 + 15 * MIN)
  assert.equal(r15.ran, true)
  assert.deepEqual(db.sent, [{ t: T0 + 12 * MIN, at: T0 + 15 * MIN, stale: false }])
})

test('a lost invalidation delays the reminder by at most MAX_AGE_MS + one tick, and it still goes out', async () => {
  for (const offset of [1, 7, 33, 90, 179]) { // minutes between the state read and the new reminder's time
    const db = fakeDb([T0 + 24 * 60 * MIN])
    const store = W.memoryStore()
    await call(db, store, T0) // state read at T0
    db.times.push(T0 + offset * MIN)
    store.loseResets(1)
    store.reset() // lost
    let sentAt = null
    for (let t = T0 + 5 * MIN; t <= T0 + 6 * 60 * MIN && sentAt == null; t += 5 * MIN) {
      await call(db, store, t)
      sentAt = db.sent.find((s) => s.t === T0 + offset * MIN)?.at ?? null
    }
    assert.ok(sentAt != null, `offset ${offset}: never ran`)
    assert.ok(sentAt - T0 <= W.MAX_AGE_MS + W.TICK_MS, `offset ${offset}: ran ${(sentAt - T0) / MIN} min after the read`)
    assert.equal(db.sent.find((s) => s.t === T0 + offset * MIN).stale, false, `offset ${offset}: would be dropped as stale`)
  }
})

test('grace: only rows the stale state could not have known about get the longer window', () => {
  const prev = W.wakeState(T0 + 200 * MIN, T0)
  const g = W.graceFor(prev)
  assert.equal(W.staleLimitFor(g, T0 + 10 * MIN), W.GRACE_STALE_MS) // written after the read, due before prev.at
  assert.equal(W.staleLimitFor(g, T0 - 4 * MIN), W.GRACE_STALE_MS) // jitter slack
  assert.equal(W.staleLimitFor(g, T0 - 60 * MIN), undefined) // older than the read: an outage, not the cache
  assert.equal(W.staleLimitFor(g, T0 + 200 * MIN), undefined) // the time the state knew about
  assert.equal(W.staleLimitFor(null, T0), undefined)
  assert.equal(W.staleLimitFor(W.graceFor(W.wakeState(null, T0)), T0 + 300 * MIN), W.GRACE_STALE_MS) // state knew of no reminder
  // decide(): the longer window applies only when passed.
  const base = { kind: 'morning', nowMs: T0 + 100 * MIN, tz: 'Asia/Kolkata', dueAt: T0 + 10 * MIN, localTime: '05:40', state: {} }
  assert.equal(decide(base).reason, 'stale')
  assert.equal(decide({ ...base, staleMs: W.GRACE_STALE_MS }).action, 'send')
})

test('force runs the sender and drops the cached state', async () => {
  const db = fakeDb([T0 + 600 * MIN])
  const store = W.memoryStore()
  await call(db, store, T0)
  const r = await W.runGate({ store, now: T0 + MIN, clock: () => T0 + MIN, lookup: db.lookup, tick: db.tickAt(T0 + MIN), force: true })
  assert.equal(r.ran, true); assert.equal(r.reason, 'forced')
  assert.equal(store.entries.size, 0)
})

// A held reminder must survive whatever drops the chain before the safety net fires: another device's
// save (a good invalidation), ?force=1, or a manual purge. Each scenario: a reminder is held back by a
// stale state, then the chain is dropped at `dropMin`; the reminder still goes out, not as stale.
async function heldThenDropped({ dueMin, dropMin, how, race = false }) {
  const db = fakeDb([T0 + 24 * 60 * MIN])
  const store = W.memoryStore()
  if (race) {
    // Root race: the lookup runs before the write commits, the root is stored after its invalidation.
    const lookup = db.lookup
    db.lookup = async () => { const r = await lookup(); db.times.push(T0 + dueMin * MIN); return r }
    await call(db, store, T0)
    db.lookup = lookup
  } else {
    await call(db, store, T0)
    db.times.push(T0 + dueMin * MIN)
    store.loseResets(1)
    store.reset() // lost
  }
  for (let t = T0 + 5 * MIN; t <= T0 + 6 * 60 * MIN; t += 5 * MIN) {
    if (t === T0 + dropMin * MIN) {
      if (how === 'force') { await W.runGate({ store, now: t, clock: () => t, lookup: db.lookup, tick: db.tickAt(t), force: true }); continue }
      if (how === 'save') { db.times.push(t + 20 * 60 * MIN); store.reset() } // another device saves its times
      if (how === 'purge') store.reset()
    }
    await call(db, store, t)
    if (db.sent.some((s) => s.t === T0 + dueMin * MIN)) break
  }
  return db.sent.find((s) => s.t === T0 + dueMin * MIN)
}

test('a lost invalidation, then a good one from another device: the held reminder still goes out', async () => {
  for (const [dueMin, dropMin] of [[30, 80], [5, 45], [10, 175], [60, 100]]) {
    const s = await heldThenDropped({ dueMin, dropMin, how: 'save' })
    assert.ok(s, `due +${dueMin}, drop +${dropMin}: never sent`)
    assert.equal(s.stale, false, `due +${dueMin}, drop +${dropMin}: dropped as stale`)
  }
})

test('the root race, then another invalidation: the held reminder still goes out', async () => {
  for (const dropMin of [45, 100, 170]) {
    const s = await heldThenDropped({ dueMin: 5, dropMin, how: 'save', race: true })
    assert.ok(s && !s.stale, `drop +${dropMin}: ${JSON.stringify(s)}`)
  }
  const s = await heldThenDropped({ dueMin: 5, dropMin: 0, how: 'none', race: true }) // the safety net alone
  assert.ok(s && !s.stale)
})

test('a held reminder, then ?force=1 or a manual purge: it goes out, not dropped', async () => {
  for (const how of ['force', 'purge']) {
    for (const [dueMin, dropMin] of [[30, 75], [5, 180]]) {
      const s = await heldThenDropped({ dueMin, dropMin, how })
      assert.ok(s && !s.stale, `${how} due +${dueMin} drop +${dropMin}: ${JSON.stringify(s)}`)
    }
  }
})

test('rootGrace: rows due before a fresh root was read get the long window, back to GRACE_LOOKBACK_MS', () => {
  const overdue = W.wakeState(T0 - 40 * MIN, T0) // root read at T0, a row 40 min overdue
  const g = W.rootGrace(overdue, T0)
  assert.equal(W.staleLimitFor(g, T0 - 40 * MIN), W.GRACE_STALE_MS)
  assert.equal(W.staleLimitFor(g, T0 - W.GRACE_LOOKBACK_MS + MIN), W.GRACE_STALE_MS)
  assert.equal(W.staleLimitFor(g, T0 - W.GRACE_LOOKBACK_MS - MIN), undefined)
  assert.equal(W.staleLimitFor(g, T0 + 10 * MIN), undefined) // due after the read: the normal rule
  const ahead = W.rootGrace(W.wakeState(T0 + 100 * MIN, T0), T0)
  assert.equal(W.staleLimitFor(ahead, T0 + 20 * MIN), W.GRACE_STALE_MS) // like graceFor: written after the read
  assert.equal(W.staleLimitFor(ahead, T0 + 100 * MIN), undefined)
  assert.ok(W.GRACE_LOOKBACK_MS < W.GRACE_STALE_MS)
})

test('a graced reminder is checked against quiet hours, the local day and the evening cap at send time', () => {
  // 21:30 India log reminder, quiet 22:00–07:00, held by a stale gate and sent 3 h later (00:30).
  const due = Date.UTC(2027, 0, 4, 16, 0) // 21:30 IST
  const base = { kind: 'log', tz: 'Asia/Kolkata', dueAt: due, plannedAt: due, localTime: '21:30', quiet: { start: '22:00', end: '07:00' }, state: {}, staleMs: W.GRACE_STALE_MS }
  assert.equal(decide({ ...base, nowMs: due + 3 * 60 * MIN }).reason, 'quiet')
  assert.equal(decide({ ...base, nowMs: due + 20 * MIN }).action, 'send') // on time: planned time rules, as before
  // No quiet hours: after local midnight it is yesterday's reminder.
  assert.equal(decide({ ...base, quiet: null, nowMs: due + 3 * 60 * MIN }).reason, 'stale')
  assert.equal(decide({ ...base, quiet: null, nowMs: due + 2 * 60 * MIN }).action, 'send') // 23:30, same day
  // A 17:00 mantra held until 19:00 is an evening send: the one-per-evening cap applies.
  const m = Date.UTC(2027, 0, 4, 11, 30) // 17:00 IST
  const state = { lastPushAt: Date.UTC(2027, 0, 4, 12, 40), sentDay: '2027-01-04', sentCount: 1 } // an 18:10 IST push
  const mm = { kind: 'mantra', tz: 'Asia/Kolkata', dueAt: m, plannedAt: m, localTime: '17:00', state, staleMs: W.GRACE_STALE_MS }
  assert.equal(decide({ ...mm, nowMs: m + 3 * 60 * MIN }).reason, 'cap') // 20:00, 110 min after the last push
})

test('scheduleChanged outside a request is a no-op, and the test hook sees it', () => {
  W.__setInvalidate(null)
  assert.doesNotThrow(() => W.scheduleChanged('x'))
  const seen = []
  W.__setInvalidate((r) => seen.push(r))
  W.scheduleChanged('subscribe')
  W.__setInvalidate(null)
  assert.deepEqual(seen, ['subscribe'])
})
