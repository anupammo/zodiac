// Account retention against a real Postgres (lib/account/retention.js, POST /api/account/retention).
// Needs a scratch database with neon/migrations applied (006 onwards plus the push tables); it
// deletes every row in users, user_data, push_subscriptions and push_reminders. Run:
//   RETENTION_DB_URL='postgresql://postgres@/mydb?host=/tmp&port=55432' PG_MODULE_DIR=<dir with pg> \
//     node --import ./tests/alias.mjs --test tests/db/retention.test.mjs
import assert from 'node:assert/strict'
import { test, after } from 'node:test'
import { shim } from './pgshim.mjs'

const url = process.env.RETENTION_DB_URL
if (!url) throw new Error('set RETENTION_DB_URL to a scratch database')
process.env.DATABASE_URL = 'postgresql://unused@127.0.0.1:9/unused' // the route's "configured" check
process.env.CRON_SECRET = 'test-cron-secret-0123456789'
delete process.env.ACCOUNT_STORE
const sql = shim(url)
const A = await import('@/lib/account/server.js')
A.__setDb(sql)
const R = await import('@/lib/account/retention.js')
const route = await import('@/app/api/account/retention/route.js')
after(() => sql.end())

const Y3 = "3 years"
const enforce = (q = {}, env = {}) => R.retentionConfig({ ACCOUNT_RETENTION_MODE: 'enforce', ...env }, q)

async function reset() {
  await sql`DELETE FROM push_subscriptions`
  await sql`DELETE FROM user_data`
  await sql`DELETE FROM users`
}
/** A user whose last_seen is `seen` ago and (optionally) warned `warned` ago on `channel`. */
async function user(label, { seen, warned = null, channel = 'email', email = `${label}@example.test`, sub = true, data = true }) {
  const [u] = await sql`
    INSERT INTO users (google_sub, email, name, last_seen, retention_warned_at, retention_warn_channel)
    VALUES (${'test:' + label}, ${email}, ${label}, now() - ${seen}::interval,
            CASE WHEN ${warned}::text IS NULL THEN NULL ELSE now() - ${warned}::interval END,
            CASE WHEN ${warned}::text IS NULL THEN NULL ELSE ${channel} END)
    RETURNING id`
  if (data) await sql`INSERT INTO user_data (user_id, data, bytes) VALUES (${u.id}, '{"members":[]}'::jsonb, 14)`
  if (sub) {
    const [s] = await sql`INSERT INTO push_subscriptions (endpoint, p256dh, auth, locale, tz, user_id)
      VALUES (${'https://push.test.invalid/' + label}, 'p', 'a', 'en', 'Asia/Kolkata', ${u.id}) RETURNING id`
    await sql`INSERT INTO push_reminders (subscription_id, kind, local_time, next_at) VALUES (${s.id}, 'morning', '07:30', now())`
  }
  return u.id
}
const snapshot = async () => ({
  users: await sql`SELECT google_sub, email, last_seen, retention_warned_at, retention_warn_channel FROM users ORDER BY google_sub`,
  data: await sql`SELECT user_id, version FROM user_data ORDER BY user_id`,
  subs: await sql`SELECT endpoint, user_id FROM push_subscriptions ORDER BY endpoint`,
  rem: await sql`SELECT subscription_id, kind FROM push_reminders ORDER BY subscription_id`,
})
const row = async (label) => (await sql`SELECT * FROM users WHERE google_sub = ${'test:' + label}`)[0] || null
const has = async (label) => Boolean(await row(label))
const subsOf = async (label) => (await sql`SELECT count(*)::int n FROM push_subscriptions WHERE endpoint = ${'https://push.test.invalid/' + label}`)[0].n
const remOf = async (label) => (await sql`SELECT count(*)::int n FROM push_reminders r JOIN push_subscriptions s ON s.id = r.subscription_id WHERE s.endpoint = ${'https://push.test.invalid/' + label}`)[0].n

// The standard population.
async function population() {
  await reset()
  await user('recent', { seen: '1 day' })
  await user('twoyears', { seen: '2 years' })
  await user('recentOldNotice', { seen: '1 day', warned: '400 days' }) // came back after a notice
  await user('window', { seen: `${Y3} -20 days` }) // inside the 30-day notice window
  await user('oldUnwarned', { seen: `${Y3} 40 days` })
  await user('deletable', { seen: `${Y3} 40 days`, warned: '35 days' })
  await user('freshNotice', { seen: `${Y3} 40 days`, warned: '10 days' })
  await user('unnotified', { seen: `${Y3} 40 days`, warned: '35 days', channel: 'none' })
  await user('staleNotice', { seen: `${Y3} 40 days`, warned: '4 years' }) // notice from before the last visit
  // A subscription not linked to any account must never be touched.
  await sql`INSERT INTO push_subscriptions (endpoint, p256dh, auth, locale, tz) VALUES ('https://push.test.invalid/anon', 'p', 'a', 'en', 'UTC')`
}

test('every table that references users is in USER_TABLES', async () => {
  const fks = await sql`
    SELECT c.conrelid::regclass::text AS table, a.attname AS column, c.confdeltype AS ondelete
    FROM pg_constraint c JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey)
    WHERE c.contype = 'f' AND c.confrelid = 'users'::regclass ORDER BY 1`
  assert.deepEqual(fks.map((f) => `${f.table}.${f.column}`).sort(), R.USER_TABLES.map((t) => `${t.table}.${t.column}`).sort())
  // push_reminders hangs off push_subscriptions with ON DELETE CASCADE.
  const [r] = await sql`SELECT confdeltype FROM pg_constraint WHERE contype = 'f' AND conrelid = 'push_reminders'::regclass AND confrelid = 'push_subscriptions'::regclass`
  assert.equal(r.confdeltype, 'c')
})

test('report-only by default: counts, writes nothing', async () => {
  await population()
  const before = await snapshot()
  const s = await R.runRetention({ config: R.retentionConfig({}), sender: R.noneSender, sql })
  assert.equal(s.mode, 'report')
  assert.deepEqual({ inactive: s.inactive, warnDue: s.warnDue, deleteDue: s.deleteDue, deleteBlocked: s.deleteBlocked, deleted: s.deleted, warned: s.warned },
    { inactive: 6, warnDue: 3, deleteDue: 1, deleteBlocked: 1, deleted: 0, warned: 0 })
  assert.deepEqual(await snapshot(), before)
  // Any value other than "enforce" is report-only too.
  await R.runRetention({ config: R.retentionConfig({ ACCOUNT_RETENTION_MODE: 'Enforce!' }), sender: R.noneSender, sql })
  assert.deepEqual(await snapshot(), before)
})

test('dry=1 under enforce writes nothing', async () => {
  await population()
  const before = await snapshot()
  const s = await R.runRetention({ config: enforce({ dry: '1' }), sender: R.noneSender, sql })
  assert.equal(s.mode, 'enforce'); assert.equal(s.dryRun, true); assert.equal(s.deleteDue, 1)
  assert.deepEqual(await snapshot(), before)
})

test('enforce (no email provider): deletes only the emailed + 30-day-old notice, records "none" notices', async () => {
  await population()
  const recentBefore = await row('recent'); const backBefore = await row('recentOldNotice')
  const s = await R.runRetention({ config: enforce(), sender: R.noneSender, sql })
  assert.equal(s.deleted, 1); assert.equal(s.deletedSubscriptions, 1); assert.equal(s.deletedData, 1)
  assert.equal(s.warned, 3); assert.equal(s.deleteBlocked, 1)
  assert.equal(await has('deletable'), false)
  assert.equal(await subsOf('deletable'), 0); assert.equal(await remOf('deletable'), 0)
  assert.equal((await sql`SELECT count(*)::int n FROM user_data d LEFT JOIN users u ON u.id = d.user_id WHERE u.id IS NULL`)[0].n, 0)
  for (const l of ['window', 'oldUnwarned', 'staleNotice']) {
    const r = await row(l); assert.equal(r.retention_warn_channel, 'none'); assert.ok(r.retention_warned_at > r.last_seen)
  }
  // Untouched: recent users, a notice younger than 30 days, an unemailed notice, the anonymous device.
  assert.deepEqual(await row('recent'), recentBefore)
  assert.deepEqual(await row('recentOldNotice'), backBefore)
  assert.equal((await row('twoyears')).retention_warned_at, null)
  assert.ok(await has('freshNotice')); assert.ok(await has('unnotified'))
  assert.equal((await row('unnotified')).retention_warn_channel, 'none')
  for (const l of ['recent', 'twoyears', 'freshNotice', 'unnotified', 'anon']) assert.equal(await subsOf(l), 1, l)
})

test('idempotent: a second run changes nothing', async () => {
  await population()
  await R.runRetention({ config: enforce(), sender: R.noneSender, sql })
  const mid = await snapshot()
  const s = await R.runRetention({ config: enforce(), sender: R.noneSender, sql })
  assert.equal(s.deleted, 0); assert.equal(s.warned, 0); assert.equal(s.warnDue, 0)
  assert.deepEqual(await snapshot(), mid)
})

test('per-run cap on deletions (and ?max lowers it), oldest first', async () => {
  await reset()
  for (let i = 0; i < 5; i++) await user(`old${i}`, { seen: `${Y3} ${100 + i} days`, warned: '40 days' })
  await user('recent', { seen: '2 hours' })
  let s = await R.runRetention({ config: enforce({}, { ACCOUNT_RETENTION_MAX_DELETES: '2' }), sender: R.noneSender, sql })
  assert.equal(s.deleteDue, 5); assert.equal(s.deleted, 2)
  assert.equal(await has('old4'), false); assert.equal(await has('old3'), false); assert.ok(await has('old2'))
  s = await R.runRetention({ config: enforce({ max: '1' }), sender: R.noneSender, sql })
  assert.equal(s.maxDeletes, 1); assert.equal(s.deleted, 1)
  s = await R.runRetention({ config: enforce(), sender: R.noneSender, sql })
  assert.equal(s.deleted, 2); assert.ok(await has('recent'))
  assert.equal((await sql`SELECT count(*)::int n FROM users`)[0].n, 1)
})

test('cap on notices', async () => {
  await reset()
  for (let i = 0; i < 4; i++) await user(`w${i}`, { seen: `${Y3} -${i + 1} days` })
  const s = await R.runRetention({ config: enforce({}, { ACCOUNT_RETENTION_MAX_WARNINGS: '3' }), sender: R.noneSender, sql })
  assert.equal(s.warnDue, 4); assert.equal(s.warned, 3)
  assert.equal((await R.runRetention({ config: enforce(), sender: R.noneSender, sql })).warned, 1)
})

// { channel: 'email' } sender over `deliver(list) → accepted?` (the interface lib/account/retention.js expects).
const mailSender = (deliver) => ({ channel: 'email', async send(list) { return (await deliver(list)) ? new Set(list.map((u) => u.id)) : new Set() } })

test('email sender: emails due accounts (and upgrades "none" notices); a refused batch records nothing', async () => {
  await population()
  const calls = []
  // A stand-in for an email path the owner runs (none is built in: no third-party services).
  const ok = mailSender(async (list) => { calls.push(list.map((u) => ({ to: u.email, text: R.NOTICE.text(u.name, 'https://example.test/account') }))); return true })
  const s = await R.runRetention({ config: enforce(), sender: ok, sql })
  assert.equal(s.channel, 'email'); assert.equal(s.deleted, 1)
  // window, oldUnwarned, staleNotice and unnotified (old "none" notice, has an email) get an email now.
  assert.equal(s.warned, 4); assert.equal(calls.length, 1)
  assert.deepEqual(calls[0].map((m) => m.to).sort(), ['oldUnwarned@example.test', 'staleNotice@example.test', 'unnotified@example.test', 'window@example.test'])
  assert.match(calls[0][0].text, /https:\/\/example\.test\/account/)
  for (const l of ['window', 'oldUnwarned', 'staleNotice', 'unnotified']) assert.equal((await row(l)).retention_warn_channel, 'email')
  // The upgraded notice restarts the 30 days: unnotified is not deleted on the next run.
  const again = await R.runRetention({ config: enforce(), sender: ok, sql })
  assert.equal(again.deleted, 0); assert.equal(again.warned, 0); assert.ok(await has('unnotified'))

  await population()
  const before = await snapshot()
  const bad = mailSender(async () => false)
  const log = console.log; console.log = () => {}
  const f = await R.runRetention({ config: enforce({}, { ACCOUNT_RETENTION_MAX_DELETES: '0' }), sender: bad, sql })
  console.log = log
  assert.equal(f.warned, 0); assert.equal(f.warnFailed, 4)
  assert.deepEqual(await snapshot(), before)
})

test('ACCOUNT_RETENTION_ALLOW_UNNOTIFIED=1 also deletes after a "none" notice', async () => {
  await population()
  const s = await R.runRetention({ config: enforce({}, { ACCOUNT_RETENTION_ALLOW_UNNOTIFIED: '1' }), sender: R.noneSender, sql })
  assert.equal(s.deleted, 2); assert.equal(await has('unnotified'), false); assert.equal(await has('deletable'), false)
  assert.ok(await has('freshNotice')); assert.ok(await has('recent'))
})

test('activity: touchUser writes at most once a day and voids an old notice', async () => {
  await population()
  const id = (await row('deletable')).id
  await A.touchUser(id)
  const t1 = (await row('deletable')).last_seen
  assert.ok(Date.now() - t1.getTime() < 60_000)
  await A.touchUser(id)
  assert.equal((await row('deletable')).last_seen.getTime(), t1.getTime())
  const s = await R.runRetention({ config: enforce(), sender: R.noneSender, sql })
  assert.equal(s.deleted, 0); assert.ok(await has('deletable'))
  assert.equal((await row('deletable')).retention_warn_channel, 'email') // left as is, but no longer counts
})

test('route: Bearer CRON_SECRET required; returns counts only; ?dry=1', async () => {
  await population()
  const before = await snapshot()
  const req = (q = '', auth = `Bearer ${process.env.CRON_SECRET}`) => new Request(`http://localhost/api/account/retention${q}`, { method: 'POST', headers: auth ? { authorization: auth } : {} })
  assert.equal((await route.POST(req('', ''))).status, 401)
  assert.equal((await route.POST(req('', 'Bearer wrong-secret-0123456789xx'))).status, 401)
  const log = console.log; const lines = []; console.log = (...a) => lines.push(a.join(' '))
  process.env.ACCOUNT_RETENTION_MODE = 'enforce'
  const r = await route.POST(req('?dry=1'))
  delete process.env.ACCOUNT_RETENTION_MODE
  const r2 = await route.GET(req())
  console.log = log
  assert.equal(r.status, 200)
  const body = await r.json()
  assert.equal(body.dryRun, true); assert.equal(body.deleteDue, 1); assert.equal(body.channel, 'none')
  assert.equal((await r2.json()).mode, 'report')
  assert.doesNotMatch(JSON.stringify(body) + lines.join('\n'), /@example\.test|[0-9a-f]{8}-[0-9a-f]{4}-/)
  assert.deepEqual(await snapshot(), before)
})

test('two enforce runs at once (email sender) never mail an account twice; a sender that throws leaves the rows as before', async () => {
  await population()
  const mails = []
  let release
  const gate = new Promise((r) => { release = r })
  const slow = mailSender(async (list) => { mails.push(...list.map((u) => u.email)); await gate; return true })
  const cfg = enforce({}, { ACCOUNT_RETENTION_MAX_DELETES: '0' })
  const a = R.runRetention({ config: cfg, sender: slow, sql })
  await new Promise((r) => setTimeout(r, 200)) // a has claimed and is sending
  const b = await R.runRetention({ config: cfg, sender: slow, sql }) // a second run meanwhile finds nothing to send
  release()
  const sa = await a
  assert.equal(b.warned, 0); assert.equal(sa.warned, 4)
  assert.equal(mails.length, 4, `mails: ${mails.join(', ')}`)
  assert.equal(new Set(mails).size, 4)
  for (const l of ['window', 'oldUnwarned', 'staleNotice', 'unnotified']) assert.equal((await row(l)).retention_warn_channel, 'email')

  await population()
  const before = await snapshot()
  const boom = { channel: 'email', async send() { throw new Error('smtp down') } }
  await assert.rejects(R.runRetention({ config: cfg, sender: boom, sql }), /smtp down/)
  assert.deepEqual(await snapshot(), before)
})
