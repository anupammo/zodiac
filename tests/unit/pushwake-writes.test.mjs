// Every write to push_subscriptions / push_reminders must either tell the sleep gate
// (scheduleChanged() in lib/push/wake.js, so the next cron tick reads the database) or be listed
// below with the reason it can never make a reminder due sooner. A new write path that does
// neither fails this test: without the call, the gate could sleep through its reminder for up to
// MAX_AGE_MS (it would still go out, late; see tests/unit/pushwake.test.mjs). Run: npm test
import assert from 'node:assert/strict'
import { test } from 'node:test'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const DIRS = ['app', 'lib', 'components', 'worker', 'neon', 'scripts', 'middleware.js']

// file → function → why it needs no invalidation.
const NEUTRAL = {
  'lib/push/server.js': {
    setSign: 'changes the sign text only; next_at is untouched',
    setPause: 'paused_until only: a paused reminder still comes due at its next_at and is skipped; resuming moves no next_at',
    deleteSubscription: 'removes reminders: the next wake can only get later (an early wake then finds nothing, once)',
    sendTest: 'sends at once and sets last_test_at; schedules nothing',
    claim: 'the sender itself: the cron route records the next wake after every run',
    sendDue: 'the sender itself: the cron route records the next wake after every run',
  },
  'lib/account/server.js': {
    deleteUser: 'removes subscriptions (cascade to reminders): the next wake can only get later',
    linkSubscription: 'sets user_id only',
  },
  'lib/account/retention.js': {
    runRetention: 'removes subscriptions of deleted accounts: the next wake can only get later',
  },
}

const WRITE = /\b(INSERT\s+INTO|UPDATE|DELETE\s+FROM)\s+(push_subscriptions|push_reminders)\b/i

function files(p) {
  const abs = path.join(ROOT, p)
  if (!fs.existsSync(abs)) return []
  if (fs.statSync(abs).isFile()) return [p]
  return fs.readdirSync(abs, { withFileTypes: true }).flatMap((d) =>
    d.name === 'node_modules' || d.name.startsWith('.') ? [] : d.isDirectory() ? files(path.join(p, d.name)) : /\.(m?js|cjs)$/.test(d.name) ? [path.join(p, d.name)] : [])
}

/** Top-level functions of a file: name → source (from its declaration to the next top-level one). */
function topLevel(src) {
  const lines = src.split('\n')
  const starts = []
  lines.forEach((l, i) => {
    const m = /^(?:export\s+)?(?:default\s+)?(?:async\s+)?function\s*\*?\s*([A-Za-z0-9_$]+)/.exec(l) ||
      /^(?:export\s+)?const\s+([A-Za-z0-9_$]+)\s*=\s*(?:async\s+)?(?:\([^)]*\)|[A-Za-z0-9_$]+)\s*=>/.exec(l)
    if (m) starts.push({ name: m[1], i })
  })
  return starts.map((s, k) => ({ name: s.name, body: lines.slice(s.i, k + 1 < starts.length ? starts[k + 1].i : lines.length).join('\n') }))
}

const writers = []
for (const f of DIRS.flatMap(files)) {
  const src = fs.readFileSync(path.join(ROOT, f), 'utf8')
  if (!WRITE.test(src)) continue
  // Strip comments so a write mentioned in prose doesn't count.
  const code = src.replace(/\/\*[\s\S]*?\*\//g, (c) => c.replace(/[^\n]/g, ' ')).replace(/(^|[^:'"`])\/\/.*$/gm, '$1')
  const fns = topLevel(code)
  for (const fn of fns) if (WRITE.test(fn.body)) writers.push({ file: f, name: fn.name, body: fn.body })
  // A write outside any function (module scope) can't be attributed: fail loudly.
  const covered = fns.map((x) => x.body).join('\n')
  const stray = code.split('\n').filter((l) => WRITE.test(l) && !covered.includes(l))
  assert.deepEqual(stray, [], `${f}: write outside a function`)
}

test('the scan finds the known write paths (so it is not silently matching nothing)', () => {
  const names = writers.map((w) => `${w.file}:${w.name}`)
  for (const n of ['lib/push/server.js:saveSubscription', 'lib/push/server.js:markSeen', 'lib/push/server.js:sendDue', 'lib/account/server.js:deleteUser'])
    assert.ok(names.includes(n), `${n} not found in ${names.join(', ')}`)
})

test('every write to push_subscriptions / push_reminders invalidates the sleep gate or is listed as unable to make a reminder sooner', () => {
  const missing = writers.filter((w) => !/\bscheduleChanged\s*\(/.test(w.body) && !NEUTRAL[w.file]?.[w.name])
  assert.deepEqual(missing.map((w) => `${w.file}:${w.name}`), [],
    'call scheduleChanged() after the write (lib/push/wake.js), or add the function to NEUTRAL with the reason it can never make a reminder due sooner')
})

test('the neutral list has no stale entries', () => {
  for (const [file, fns] of Object.entries(NEUTRAL)) for (const name of Object.keys(fns))
    assert.ok(writers.some((w) => w.file === file && w.name === name), `${file}:${name} is listed but no longer writes`)
})

test('the paths that can make a reminder sooner do invalidate', () => {
  const must = ['lib/push/server.js:saveSubscription', 'lib/push/server.js:markSeen']
  for (const n of must) {
    const w = writers.find((x) => `${x.file}:${x.name}` === n)
    assert.ok(w && /\bscheduleChanged\s*\(/.test(w.body), `${n} must call scheduleChanged()`)
  }
})
