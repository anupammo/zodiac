// The push sender's throughput pieces (tests/load measures them at scale): the streaming send pool
// in lib/push/server.js and the cached time-zone formatters in lib/push/schedule.js. Run: npm test
import assert from 'node:assert/strict'
import { test } from 'node:test'
const { stream } = await import('@/lib/push/server.js')
const { partsIn, isValidTimeZone, localTimeIn, nextFor } = await import('@/lib/push/schedule.js')

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const batches = (list) => { let i = 0; return async () => (i < list.length ? list[i++] : null) }

test('stream: every item of every batch runs once, at most n at a time, next() never twice at once', async () => {
  const list = Array.from({ length: 7 }, (_, b) => Array.from({ length: b === 3 ? 0 : 5 }, (_, i) => `${b}-${i}`))
  let inFlight = 0, peak = 0, nextBusy = false, overlap = false
  const src = batches(list)
  const next = async () => { if (nextBusy) overlap = true; nextBusy = true; await sleep(3); nextBusy = false; return src() }
  const seen = []
  const { notStarted, error } = await stream(next, 3, async (x) => { inFlight++; peak = Math.max(peak, inFlight); await sleep(2 + (x.length % 3)); seen.push(x); inFlight-- })
  assert.equal(error, null); assert.deepEqual(notStarted, [])
  assert.deepEqual(seen.sort(), list.flat().sort())
  assert.ok(peak <= 3, `peak ${peak}`); assert.equal(overlap, false)
})

test('stream: one slow item does not hold back the next batch', async () => {
  const done = []
  const { notStarted } = await stream(batches([['slow', 'a1', 'a2'], ['b1', 'b2', 'b3']]), 2, async (x) => { await sleep(x === 'slow' ? 300 : 5); done.push(x) })
  assert.deepEqual(notStarted, [])
  assert.equal(done.at(-1), 'slow') // the second batch finished while the slow send was still going
  assert.ok(done.indexOf('b3') < done.indexOf('slow'))
})

test('stream: nothing starts after the deadline; the rest is returned', async () => {
  const started = []
  const deadline = Date.now() + 40
  const { notStarted } = await stream(batches([Array.from({ length: 20 }, (_, i) => i)]), 2, async (x) => { started.push(x); await sleep(15) }, deadline)
  assert.ok(started.length >= 2 && started.length < 20, `started ${started.length}`)
  assert.deepEqual([...started, ...notStarted].sort((a, b) => a - b), Array.from({ length: 20 }, (_, i) => i))
})

test('stream: an error from next() stops claiming, keeps what was handed out, and is returned', async () => {
  let calls = 0
  const next = async () => { calls++; if (calls === 2) throw new Error('db down'); return ['x', 'y'] }
  const seen = []
  const { notStarted, error } = await stream(next, 4, async (x) => { seen.push(x) })
  assert.equal(error?.message, 'db down'); assert.deepEqual(notStarted, []); assert.deepEqual(seen, ['x', 'y']); assert.equal(calls, 2)
})

test('time zones: cached formatters give the same wall clock as a fresh one, DST included', () => {
  const zones = ['Asia/Kolkata', 'America/New_York', 'Europe/London', 'Asia/Dhaka', 'Australia/Lord_Howe', 'America/St_Johns', 'UTC']
  for (const tz of zones) {
    const fresh = new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' })
    for (let ms = Date.UTC(2026, 2, 7); ms < Date.UTC(2026, 2, 7) + 300 * 86400000; ms += 86400000 * 3 + 3517000) {
      const p = Object.fromEntries(fresh.formatToParts(new Date(ms)).map((x) => [x.type, x.value]))
      assert.deepEqual(partsIn(ms, tz), { y: +p.year, m: +p.month, d: +p.day, h: +p.hour, min: +p.minute, s: +p.second }, `${tz} ${new Date(ms).toISOString()}`)
    }
  }
  // 07:30 in New York across the March change: still 07:30 local the next day.
  const t = nextFor('morning', '07:30', 'America/New_York', Date.UTC(2026, 2, 8, 3))
  assert.equal(localTimeIn(t.getTime(), 'America/New_York'), '07:30')
})

test('time zones: validity is still checked, valid or not, however often it is asked', () => {
  for (let i = 0; i < 3; i++) {
    assert.equal(isValidTimeZone('Asia/Kolkata'), true)
    assert.equal(isValidTimeZone('Mars/Olympus'), false)
    assert.equal(isValidTimeZone(''), false)
    assert.equal(isValidTimeZone('x'.repeat(65)), false)
    assert.equal(isValidTimeZone(null), false)
  }
  assert.throws(() => partsIn(0, 'Mars/Olympus'), RangeError)
})

test('rate limiter: once a bucket is over its limit, the rest of that window is answered without the database', async () => {
  const { hit, LIMITS } = await import('@/lib/ratelimit.js')
  const [max, windowSec] = LIMITS.push
  const counts = new Map()
  let calls = 0
  const sql = (strings, ...vals) => {
    calls++
    if (/^\s*DELETE/.test(strings[0])) return Promise.resolve([])
    const k = `${vals[0]}|${vals[1]}`
    counts.set(k, (counts.get(k) || 0) + 1)
    return Promise.resolve([{ n: counts.get(k) }])
  }
  const t0 = Date.UTC(2026, 11, 28, 2, 0, 5)
  const at = (s) => ({ now: new Date(t0 + s * 1000), sql })
  const origRandom = Math.random
  Math.random = () => 0.5 // no clean-up query in this test
  try {
    for (let i = 0; i < max; i++) assert.equal((await hit('push', '198.51.100.7', at(i % 50))).ok, true)
    const first = await hit('push', '198.51.100.7', at(50))
    assert.deepEqual(first, { ok: false, retryAfter: windowSec - 55 })
    const before = calls
    const again = await hit('push', '198.51.100.7', at(52))
    assert.deepEqual(again, { ok: false, retryAfter: windowSec - 57 })
    assert.equal(calls, before) // answered from memory
    assert.equal((await hit('push', '203.0.113.9', at(52))).ok, true) // another address is not affected
    assert.equal((await hit('push', '198.51.100.7', at(windowSec))).ok, true) // a new window asks again
    assert.ok(calls > before)
  } finally { Math.random = origRandom }
})
