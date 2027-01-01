// When the push cron starts the monthly account retention job (lib/account/monthly.js). Run: npm test
import assert from 'node:assert/strict'
import { test } from 'node:test'
const M = await import('@/lib/account/monthly.js')

const at = (iso) => Date.parse(iso)
const quiet = { log() {}, warn() {}, error() {} }

test('retentionMonth: from the 2nd 03:20 UTC to the end of the month', () => {
  assert.equal(M.retentionMonth(at('2027-01-01T00:00:00Z')), null) // 1st
  assert.equal(M.retentionMonth(at('2027-01-01T23:59:59.999Z')), null)
  assert.equal(M.retentionMonth(at('2027-01-02T00:00:00Z')), null)
  assert.equal(M.retentionMonth(at('2027-01-02T03:19:59.999Z')), null) // 2nd 03:19
  assert.equal(M.retentionMonth(at('2027-01-02T03:20:00Z')), '2027-01') // 2nd 03:20
  assert.equal(M.retentionMonth(at('2027-01-31T23:59:59.999Z')), '2027-01')
  // Month rollover: 1 Feb is a new month, not eligible until 2 Feb 03:20.
  assert.equal(M.retentionMonth(at('2027-02-01T00:00:00Z')), null)
  assert.equal(M.retentionMonth(at('2027-02-02T03:20:00Z')), '2027-02')
  assert.equal(M.retentionMonth(at('2028-02-29T12:00:00Z')), '2028-02') // leap day
  // Year rollover.
  assert.equal(M.retentionMonth(at('2027-12-31T23:59:59Z')), '2027-12')
  assert.equal(M.retentionMonth(at('2028-01-01T00:00:00Z')), null)
  assert.equal(M.retentionMonth(at('2028-01-02T03:19:00Z')), null)
  assert.equal(M.retentionMonth(at('2028-01-02T03:20:00Z')), '2028-01')
  // UTC, not India time: 2 Jan 08:49 IST is 03:19 UTC.
  assert.equal(M.retentionMonth(at('2027-01-02T08:49:00+05:30')), null)
  assert.equal(M.retentionMonth(at('2027-01-02T08:50:00+05:30')), '2027-01')
})

test('monthlyRetention: once a month; not before the start; cache loss only reruns', async () => {
  const store = M.memoryRetentionStore()
  let runs = 0
  const run = async () => { runs++; return { mode: 'report', warnDue: 0 } }
  const go = (iso, extra = {}) => M.monthlyRetention({ now: at(iso), store, run, log: quiet, ...extra })
  assert.deepEqual(await go('2027-01-02T03:15:00Z'), { status: 'not-yet' })
  assert.equal(store.entries.size, 0, 'nothing read or written before the start')
  assert.equal((await go('2027-01-02T03:20:00Z')).status, 'ran')
  assert.equal((await go('2027-01-02T03:25:00Z')).status, 'done')
  assert.equal((await go('2027-01-20T10:00:00Z')).status, 'done')
  assert.equal((await go('2027-01-31T23:55:00Z')).status, 'done')
  assert.equal(runs, 1)
  assert.equal((await go('2027-02-01T12:00:00Z')).status, 'not-yet')
  assert.equal((await go('2027-02-02T06:00:00Z')).status, 'ran')
  assert.equal((await go('2027-02-02T06:05:00Z')).status, 'done')
  assert.equal(runs, 2)
  store.lose()
  assert.equal((await go('2027-02-10T06:00:00Z')).status, 'ran', 'a lost marker means one more (harmless) run')
  assert.equal((await go('2027-02-10T06:05:00Z')).status, 'done')
  assert.equal(runs, 3)
  assert.equal((await go('2027-12-31T23:55:00Z')).status, 'ran')
  assert.equal((await go('2028-01-01T00:00:00Z')).status, 'not-yet')
  assert.equal((await go('2028-01-02T03:20:00Z')).status, 'ran')
  assert.equal(runs, 5)
})

test('monthlyRetention: failures retry the next day, never throw; timeouts; no time left; missing schema', async () => {
  const store = M.memoryRetentionStore()
  const errors = []
  const log = { log() {}, warn: (m) => errors.push(['warn', m]), error: (m) => errors.push(['error', m]) }
  let fail = true, runs = 0
  const run = async () => { runs++; if (fail) throw new Error('db down'); return { mode: 'report' } }
  const go = (iso, extra = {}) => M.monthlyRetention({ now: at(iso), store, run, log, ...extra })
  assert.equal((await go('2027-03-02T04:00:00Z')).status, 'failed')
  assert.equal((await go('2027-03-02T07:00:00Z')).status, 'claimed', 'not retried on every tick the same day')
  assert.equal(runs, 1)
  fail = false
  assert.equal((await go('2027-03-03T01:00:00Z')).status, 'ran', 'retried the next day')
  assert.equal((await go('2027-03-03T04:00:00Z')).status, 'done')
  assert.equal(runs, 2)
  assert.equal(errors.filter((e) => e[0] === 'error').length, 1)

  // No time left in the tick: nothing claimed, tried on a later tick.
  assert.equal((await go('2027-04-02T04:00:00Z', { budgetMs: 4000 })).status, 'no-time')
  assert.equal(store.entries.has('day:2027-04-02'), false)
  assert.equal((await go('2027-04-02T04:05:00Z')).status, 'ran')

  // The accounts tables are not migrated yet: skipped for the month with a warning, not an error every tick.
  const s3 = M.memoryRetentionStore()
  const noSchema = async () => { const e = new Error('column "retention_warned_at" does not exist'); e.code = '42703'; throw e }
  errors.length = 0
  assert.equal((await M.monthlyRetention({ now: at('2027-06-02T04:00:00Z'), store: s3, run: noSchema, log })).status, 'no-schema')
  assert.equal((await M.monthlyRetention({ now: at('2027-06-09T04:00:00Z'), store: s3, run: noSchema, log })).status, 'done')
  assert.deepEqual(errors.map((e) => e[0]), ['warn'])

  // A synchronous throw in run() is caught too.
  const s4 = M.memoryRetentionStore()
  assert.equal((await M.monthlyRetention({ now: at('2027-07-02T04:00:00Z'), store: s4, run: () => { throw new Error('boom') }, log })).status, 'failed')
})

test('monthlyRetention: a run that outlives its budget is a timeout, and the tick is not held', async () => {
  const store = M.memoryRetentionStore()
  const errors = []
  const log = { log() {}, warn() {}, error: (m) => errors.push(m) }
  const hang = () => new Promise((r) => setTimeout(() => r({ mode: 'report' }), 7000).unref())
  const t0 = Date.now()
  const r = await M.monthlyRetention({ now: at('2027-08-02T04:00:00Z'), store, run: hang, budgetMs: M.MIN_BUDGET_MS, log })
  assert.equal(r.status, 'timeout')
  assert.ok(Date.now() - t0 < M.MIN_BUDGET_MS + 1000)
  assert.match(errors[0], /timeout/)
  assert.equal(store.entries.has('month:2027-08'), false, 'no month marker: tried again')
  assert.equal((await M.monthlyRetention({ now: at('2027-08-03T04:00:00Z'), store, run: async () => ({ mode: 'report' }), log })).status, 'ran')
})

test('memoryRetentionStore skips reads nested in another compute, as unstable_cache does', async () => {
  const s = M.memoryRetentionStore()
  assert.equal(await s.getMonth('2027-09'), undefined)
  assert.equal(s.entries.has('month:2027-09'), false, 'a read writes nothing')
  assert.deepEqual(await s.day('2027-09-02', async () => ({ by: 'a' })), { by: 'a' })
  assert.deepEqual(await s.day('2027-09-02', async () => ({ by: 'b' })), { by: 'a' }, 'top level: the stored claim')
  // Nested: the read is skipped, the compute runs (and writes), like Next.js 15's unstable_cache.
  const nested = await s.day('2027-09-03', async () => s.day('2027-09-02', async () => ({ by: 'c' })))
  assert.deepEqual(nested, { by: 'c' })
})

test('monthlyRetention never calls one store function inside another (Next.js would skip the inner read)', async () => {
  const s = M.memoryRetentionStore()
  let depth = 0, maxDepth = 0
  const wrap = (f) => async (...a) => { depth++; maxDepth = Math.max(maxDepth, depth); try { return await f(...a) } finally { depth-- } }
  const store = { getMonth: wrap(s.getMonth), setMonth: wrap(s.setMonth), day: wrap(s.day) }
  const log = { log() {}, warn() {}, error() {} }
  let runs = 0
  const fail = async () => { runs++; throw new Error('db down') }
  assert.equal((await M.monthlyRetention({ now: at('2027-10-02T04:00:00Z'), store, run: fail, log })).status, 'failed')
  assert.equal((await M.monthlyRetention({ now: at('2027-10-02T09:00:00Z'), store, run: fail, log })).status, 'claimed')
  assert.equal((await M.monthlyRetention({ now: at('2027-10-03T04:00:00Z'), store, run: async () => ({ mode: 'report' }), log })).status, 'ran')
  assert.equal((await M.monthlyRetention({ now: at('2027-10-04T04:00:00Z'), store, run: fail, log })).status, 'done')
  assert.equal(runs, 1)
  assert.equal(maxDepth, 1)
})
