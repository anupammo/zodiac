// The sleep gate end to end in a real `next start` (production build): unstable_cache and
// revalidateTag as Next.js runs them, the database answered by a local Postgres through
// tests/load/neon-fetch.mjs, which counts every query. Checks that an idle /api/push/cron makes no
// query, that subscribing invalidates, that a due reminder runs the sender in the first tick after
// its time, that ?force=1 works, that a restart does not bring back a state from before an invalidation, and that /api/health makes no query by default.
// Last, with the server's clock moved to the 15th of next month (tests/load/clock-offset.mjs), that the
// monthly account retention runs once on a tick that queried anyway, and that idle ticks stay at zero.
// Then, two months on with the accounts query failing, that a failed run is not retried the same day
// (the day claim is really read from the Data Cache, also after a restart) and is retried the next day.
//
//   npx next build                                  (once)
//   LOAD_PG=... PG_MODULE_DIR=... node tests/load/wake-http.mjs --port 4402
//
// Never point this at the live site: it starts its own local server.
import { spawn } from 'node:child_process'
import { randomBytes, createECDH } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import webpush from 'web-push'
import { prepareDb, pgUrl, loadPg } from './lib/pg.mjs'
import { jitterFor } from '../../lib/push/policy.js'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(HERE, '../..')
const args = process.argv.slice(2)
const opt = (name, def) => { const i = args.indexOf(`--${name}`); return i < 0 ? def : args[i + 1] }
const PORT = Number(opt('port', 4402))
const STATS = PORT + 10
const DB = opt('db', 'wake_http_db')
const BASE = `http://localhost:${PORT}`
const CRON = randomBytes(16).toString('hex')

await prepareDb(DB, { reset: true })
// The gate's state lives in .next/cache and survives builds and restarts; an earlier run's state
// would describe another (dropped) database. Start from an empty cache.
fs.rmSync(path.join(ROOT, '.next/cache/fetch-cache'), { recursive: true, force: true })
const vapid = webpush.generateVAPIDKeys()
const env = {
  ...process.env,
  NODE_ENV: 'production',
  NODE_OPTIONS: `${process.env.NODE_OPTIONS || ''} --import ${path.join(HERE, 'neon-fetch.mjs')}`.trim(),
  LOAD_NEON_PG: pgUrl(DB), LOAD_NEON_STATS_PORT: String(STATS),
  DATABASE_URL: 'postgresql://load:load@ep-load.load.invalid/neondb',
  VAPID_PUBLIC_KEY: vapid.publicKey, VAPID_PRIVATE_KEY: vapid.privateKey, VAPID_SUBJECT: 'https://zodiac.example',
  RATE_LIMIT_SECRET: randomBytes(16).toString('hex'), CRON_SECRET: CRON,
}
for (const k of ['GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET', 'VERCEL', 'NEXTAUTH_URL']) delete env[k]
let server = null
let log = ''
const stop = () => { try { server?.kill() } catch { /* gone */ } }
process.on('exit', stop)
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
async function start() {
  server = spawn(path.join(ROOT, 'node_modules/.bin/next'), ['start', '-p', String(PORT)], { cwd: ROOT, env, stdio: ['ignore', 'pipe', 'pipe'] })
  server.stdout.on('data', (d) => { log += d })
  server.stderr.on('data', (d) => { log += d })
  for (let i = 0; ; i++) {
    try { if ((await fetch(`${BASE}/api/version`)).status < 500) break } catch { /* not yet */ }
    if (i > 200) { console.error(log); throw new Error('server did not start') }
    await sleep(300)
  }
}
async function restart() {
  const s = server
  const gone = new Promise((r) => s.once('exit', r))
  s.kill()
  await gone
  await start()
}
await start()

const queries = async () => (await (await fetch(`http://127.0.0.1:${STATS}/`)).json()).queries
const results = []
let failed = 0
const check = (name, pass, detail = '') => { results.push({ name, pass }); if (!pass) failed++; console.log(`${pass ? 'PASS' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`) }
async function cron(q = '') {
  const before = await queries()
  const res = await fetch(`${BASE}/api/push/cron${q}`, { method: 'POST', headers: { authorization: `Bearer ${CRON}` } })
  const body = await res.json()
  await sleep(150) // the cache write and tag revalidation finish after the response
  return { status: res.status, body, q: (await queries()) - before }
}
const post = async (p, body) => fetch(`${BASE}${p}`, { method: 'POST', headers: { 'content-type': 'application/json', origin: BASE }, body: JSON.stringify(body) })

// 1. First tick: the gate reads the database once (no reminders yet), then sleeps.
let r = await cron()
check('first tick reads the root from the database', r.status === 200 && r.body.asleep === true && r.q >= 1, `q=${r.q} ${JSON.stringify(r.body)}`)
let idle = 0
for (let i = 0; i < 10; i++) { r = await cron(); idle += r.q; if (!r.body.asleep) break }
check('10 idle ticks: zero database queries', idle === 0 && r.body.asleep === true, `queries=${idle}`)

// 2. /api/health makes no query unless asked.
let b = await queries()
const h = await (await fetch(`${BASE}/api/health`)).json()
check('/api/health makes no database query', (await queries()) - b === 0 && h.ok === true && h.db === 'unchecked', JSON.stringify(h))
b = await queries()
const hd = await (await fetch(`${BASE}/api/health?db=1`)).json()
check('/api/health?db=1 probes the database', (await queries()) - b === 1 && hd.db === 'ok', JSON.stringify(hd))

// 3. Subscribe a device whose jitter is 0–2 s, with a reminder at the next UTC minute (+1 if that is under 20 s away).
let endpoint = null
for (let i = 0; !endpoint; i++) { const e = `https://push.load.invalid/wake/${i}`; if (jitterFor(e) <= 2) endpoint = e }
const ecdh = createECDH('prime256v1'); ecdh.generateKeys()
const keys = { p256dh: ecdh.getPublicKey('base64url'), auth: randomBytes(16).toString('base64url') }
let at = Math.ceil((Date.now() + 20000) / 60000) * 60000
const hhmm = new Date(at).toISOString().slice(11, 16)
const sub = await post('/api/push/subscribe', { subscription: { endpoint, keys }, locale: 'en', tz: 'UTC', reminders: [{ kind: 'log', time: hhmm }] })
check('subscribe 200', sub.status === 200, String(sub.status))
r = await cron()
const expect = new Date(at + jitterFor(endpoint) * 1000).toISOString()
check('the tick after subscribing reads the database again and knows the new time', r.body.asleep === true && r.q >= 1 && r.body.nextAt === expect, `q=${r.q} nextAt=${r.body.nextAt} expected ${expect}`)
r = await cron()
check('…and the tick after that is back to zero queries', r.q === 0 && r.body.asleep === true, `q=${r.q}`)

// 4. An ordinary open (markSeen) queries but does not invalidate.
await post('/api/push/seen', { endpoint })
r = await cron()
check('an ordinary app open does not wake the gate', r.q === 0 && r.body.asleep === true, `q=${r.q}`)

// 5. Wait for the reminder time: the first tick after it runs the sender (the push itself fails: the endpoint is fake).
await sleep(Math.max(0, at + jitterFor(endpoint) * 1000 - Date.now() + 1500))
r = await cron()
check('the first tick after the reminder time runs the sender', r.body.ran === 'due' && r.body.due === 1 && r.q >= 3, `q=${r.q} ${JSON.stringify(r.body).slice(0, 200)}`)
const tomorrow = new Date(at + 86400000 + jitterFor(endpoint) * 1000).toISOString()
check('…and records tomorrow as the next wake', r.body.nextAt === tomorrow, `nextAt=${r.body.nextAt}`)
r = await cron()
check('the tick after the run walks the cached chain: zero queries', r.q === 0 && r.body.asleep === true && r.body.nextAt === tomorrow && r.body.hops === 1, `q=${r.q} ${JSON.stringify(r.body)}`)

// 6. ?force=1 runs the sender and drops the cached state.
r = await cron('?force=1')
check('?force=1 runs the sender', r.body.ran === 'forced' && r.q >= 2, `q=${r.q}`)
const forcedQ = r.q
r = await cron()
check('after a forced tick the gate reads a fresh root once', r.q === 1 && r.body.asleep === true && r.body.hops === 0, `q=${r.q} ${JSON.stringify(r.body)}`)
r = await cron()
check('…then zero again', r.q === 0, `q=${r.q}`)

// 7. A restart right after an invalidating write (self-hosted: tag marks live in memory only, the
// entries on disk). The root is keyed per process there, so the new process reads the database.
const soon = Math.ceil((Date.now() + 2 * 3600000) / 60000) * 60000
const sub2 = await post('/api/push/subscribe', { subscription: { endpoint, keys }, locale: 'en', tz: 'UTC', reminders: [{ kind: 'log', time: new Date(soon).toISOString().slice(11, 16) }] })
check('subscribe again (a sooner time) 200', sub2.status === 200, String(sub2.status))
await restart()
r = await cron()
const expect2 = new Date(soon + jitterFor(endpoint) * 1000).toISOString()
check('after a restart the first tick reads the database and knows the new time', r.q >= 1 && r.body.asleep === true && r.body.nextAt === expect2, `q=${r.q} ${JSON.stringify(r.body)} expected ${expect2}`)
r = await cron()
check('…then zero again', r.q === 0 && r.body.asleep === true, `q=${r.q}`)

// 8. Unauthorized stays 401 and queries nothing.
b = await queries()
const un = await fetch(`${BASE}/api/push/cron`, { method: 'POST' })
check('unauthorized: 401, no query', un.status === 401 && (await queries()) - b === 0)

// 9. Monthly account retention (lib/account/monthly.js). The server's clock moves to the 15th of next
// month (same time of day), a month no earlier check can have marked.
const real = new Date()
const target = Date.UTC(real.getUTCFullYear(), real.getUTCMonth() + 1, 15, real.getUTCHours(), real.getUTCMinutes(), real.getUTCSeconds())
env.LOAD_CLOCK_OFFSET_MS = String(target - real.getTime())
env.NODE_OPTIONS = `${env.NODE_OPTIONS} --import ${path.join(HERE, 'clock-offset.mjs')}`
await restart()
const logAt = log.length
// (The device's reminder is a month overdue on that clock, so this tick also runs the sender once.)
r = await cron()
check('retention: the first tick of the month that reads the database runs the job once', r.body.retention === 'ran' && r.q >= 2, `q=${r.q} ${JSON.stringify(r.body).slice(0, 200)}`)
check('…report-only, counts in the log', /account retention \{"by":"cron","month":"\d{4}-\d{2}","mode":"report"/.test(log.slice(logAt)), log.slice(logAt).split('\n').find((l) => l.includes('account retention')) || 'no log line')
for (let i = 0; i < 3 && !r.body.asleep; i++) { r = await cron(); check('…the next tick sleeps again, or finds the job done', r.body.asleep || r.body.retention === 'done', JSON.stringify(r.body).slice(0, 120)) }
idle = 0
let extra = 0
for (let i = 0; i < 5; i++) { r = await cron(); idle += r.q; if ('retention' in r.body) extra++ }
check('retention: idle ticks after it make zero queries and do not mention it', idle === 0 && extra === 0 && r.body.asleep === true, `queries=${idle}`)
r = await cron('?force=1')
check('retention: a forced run later the same month finds it done (no extra query)', r.body.ran === 'forced' && r.body.retention === 'done' && r.q === forcedQ, `q=${r.q} (forced before: ${forcedQ}) retention=${r.body.retention}`)
await restart()
r = await cron()
check('retention: after a restart the marker is still there: one query (the root), no rerun', r.q === 1 && r.body.retention === 'done', `q=${r.q} ${JSON.stringify(r.body)}`)
r = await cron()
check('…then zero again', r.q === 0 && !('retention' in r.body), `q=${r.q}`)
b = await queries()
const man = await fetch(`${BASE}/api/account/retention?dry=1`, { method: 'POST', headers: { authorization: `Bearer ${CRON}` } })
const mb = await man.json()
check('manual /api/account/retention?dry=1 still works (one read query)', man.status === 200 && mb.ok === true && mb.mode === 'report' && (await queries()) - b === 1, `${man.status} ${JSON.stringify(mb)}`)

// 10. A failed monthly run, with the real Data Cache: the day claim must hold for the rest of the UTC
// day (also after a restart), and the next day the job runs. The clock moves to the 15th two months on;
// `users` becomes a view whose every read fails (division by zero: an ordinary error, not a missing table).
const pg = loadPg()
const admin = new pg.Client({ connectionString: pgUrl(DB) })
await admin.connect()
await admin.query('ALTER TABLE users RENAME TO users_real; CREATE VIEW users AS SELECT * FROM users_real WHERE 1/0 = 1')
const day15 = Date.UTC(real.getUTCFullYear(), real.getUTCMonth() + 2, 15, real.getUTCHours(), real.getUTCMinutes(), real.getUTCSeconds())
env.LOAD_CLOCK_OFFSET_MS = String(day15 - real.getTime())
await restart()
let logAt2 = log.length
r = await cron('?force=1')
check('retention fails: the tick reports it and is not failed itself', r.status === 200 && r.body.ran === 'forced' && r.body.retention === 'failed' && r.q > forcedQ, `${r.status} q=${r.q} retention=${r.body.retention}`)
check('…one error line', (log.slice(logAt2).match(/account retention failed/g) || []).length === 1, log.slice(logAt2).split('\n').find((l) => l.includes('account retention')) || 'no log line')
logAt2 = log.length
r = await cron('?force=1')
check('retention: the same day a tick that queries finds the day claim: no second start, no accounts query', r.body.retention === 'claimed' && r.q === forcedQ && !/account retention/.test(log.slice(logAt2)), `q=${r.q} (a forced tick alone: ${forcedQ}) retention=${r.body.retention}`)
await restart()
r = await cron('?force=1')
check('…also after a restart (the claim is on disk)', r.body.retention === 'claimed' && r.q === forcedQ, `q=${r.q} retention=${r.body.retention}`)
await admin.query('DROP VIEW users; ALTER TABLE users_real RENAME TO users')
env.LOAD_CLOCK_OFFSET_MS = String(day15 + 86400000 - real.getTime())
await restart()
r = await cron('?force=1')
check('retention: the next day it runs', r.body.retention === 'ran' && r.q > forcedQ, `q=${r.q} retention=${r.body.retention}`)
r = await cron('?force=1')
check('…and then finds it done', r.body.retention === 'done' && r.q === forcedQ, `q=${r.q} retention=${r.body.retention}`)
await admin.end()

stop()
console.log(`\n${results.length - failed}/${results.length} passed`)
if (failed) { console.log(log.slice(-3000)); process.exit(1) }
