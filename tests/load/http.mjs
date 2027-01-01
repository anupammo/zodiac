// HTTP load test of the public APIs and a few static pages against a LOCAL production build
// (`next start`), with the database calls answered by a local Postgres (tests/load/neon-fetch.mjs).
// Never point this at the live site: --base must be a localhost URL.
//
//   npx next build                                     (once)
//   node tests/load/http.mjs --port 4261                starts `next start` itself
//   node tests/load/http.mjs --base http://localhost:4261   uses a server you started (with the preload)
//
// Options: --c 10,50,200 (concurrency levels)  --duration 8 (seconds per run)  --rtt 10 (ms added to
// each database query)  --db load_http_db  --only health,e (scenario names)  --out file.json
import { spawn } from 'node:child_process'
import { randomBytes, createECDH } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import webpush from 'web-push'
import { prepareDb, pgUrl } from './lib/pg.mjs'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(HERE, '../..')
const args = process.argv.slice(2)
const opt = (name, def) => { const i = args.indexOf(`--${name}`); return i < 0 ? def : args[i + 1] }
const PORT = Number(opt('port', 4261))
const CS = String(opt('c', '10,50,200')).split(',').map(Number)
const DURATION = Number(opt('duration', 8)) * 1000
const RTT = Number(opt('rtt', 10))
const DB = opt('db', 'load_http_db')
const ONLY = opt('only', null)?.split(',')
let BASE = (opt('base', null) || `http://localhost:${PORT}`).replace(/\/$/, '')
if (!/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(BASE)) throw new Error('the HTTP load test only runs against a local server')
const HOST = new URL(BASE).host

const ecdh = createECDH('prime256v1'); ecdh.generateKeys()
const KEYS = { p256dh: ecdh.getPublicKey('base64url'), auth: randomBytes(16).toString('base64url') }
let seq = 0
const ip = (i) => `10.${(i >> 16) & 255}.${(i >> 8) & 255}.${i & 255}`
const json = (body) => ({ method: 'POST', headers: { 'content-type': 'application/json', origin: BASE }, body: JSON.stringify(body) })

// name → (i) => [path, init]. `spread`: every request from its own address (many visitors);
// otherwise every request comes from one address, so the rate limiter must answer 429.
const SCENARIOS = {
  health: () => ['/api/health', {}],
  e: () => ['/api/e', json({ l: 'hi', e: [['active', ''], ['source', 'push-morning']] })],
  subscribe: (i) => ['/api/push/subscribe', json({ subscription: { endpoint: `https://push.load.invalid/http/${i % 5000}`, keys: KEYS }, locale: ['hi', 'en', 'bn'][i % 3], tz: 'Asia/Kolkata', quiet: i % 3 ? null : { start: '22:00', end: '07:00' }, reminders: [{ kind: 'morning', time: '07:30' }, ...(i % 2 ? [{ kind: 'sky', time: '08:15' }] : [])], ...(i % 2 ? { sign: 'leo' } : {}) })],
  opened: (i) => ['/api/push/opened', json({ endpoint: `https://push.load.invalid/http/${i % 5000}`, kind: 'morning', locale: 'hi', v: i % 2 ? 'sign' : null })],
  me: () => ['/api/me', {}],
  'page:/': () => ['/', {}],
  'page:/signs/leo': () => ['/signs/leo', {}],
  'page:/horoscope': () => ['/horoscope', {}],
  'page:/hi': () => ['/hi', {}],
}
// Expected answers; anything else (5xx, network errors, …) counts as an error.
const OK = { health: [200], e: [204], subscribe: [200], opened: [204], me: [200], page: [200] }

const pct = (sorted, p) => (sorted.length ? sorted[Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length))] : 0)

async function run(name, c, { spread = true, durationMs = DURATION, maxRequests = Infinity } = {}) {
  const make = SCENARIOS[name]
  const ok = OK[name.startsWith('page:') ? 'page' : name]
  const lat = [], status = {}
  let errors = 0, n = 0, rateLimited = 0, retryAfterOk = 0
  const end = Date.now() + durationMs
  const address = ip(1 + (process.pid % 1000))
  const worker = async () => {
    while (Date.now() < end && n < maxRequests) {
      const i = ++seq
      n++
      const [p, init] = make(i)
      const headers = { ...(init.headers || {}), 'x-forwarded-for': spread ? ip(i + 1000) : address }
      const t = performance.now()
      try {
        const r = await fetch(BASE + p, { ...init, headers })
        await r.arrayBuffer()
        lat.push(performance.now() - t)
        status[r.status] = (status[r.status] || 0) + 1
        if (r.status === 429) { rateLimited++; if (Number(r.headers.get('retry-after')) >= 1) retryAfterOk++ }
        else if (!ok.includes(r.status)) errors++
      } catch (e) {
        lat.push(performance.now() - t)
        status[e.cause?.code || e.name] = (status[e.cause?.code || e.name] || 0) + 1
        errors++
      }
    }
  }
  const t0 = performance.now()
  await Promise.all(Array.from({ length: c }, worker))
  const secs = (performance.now() - t0) / 1000
  lat.sort((a, b) => a - b)
  const r1 = (x) => Math.round(x * 10) / 10
  return { name, c, spread, requests: n, rps: Math.round(n / secs), p50: r1(pct(lat, 50)), p95: r1(pct(lat, 95)), p99: r1(pct(lat, 99)), max: r1(lat.at(-1) || 0), errors, errorRate: +(errors / Math.max(1, n)).toFixed(4), rateLimited, retryAfterOk, status }
}

async function waitFor(url, ms) {
  const end = Date.now() + ms
  while (Date.now() < end) {
    try { const r = await fetch(url); if (r.status < 500) return } catch { /* not yet */ }
    await new Promise((r) => setTimeout(r, 300))
  }
  throw new Error(`server at ${url} did not start`)
}

let server = null
if (!opt('base', null)) {
  await prepareDb(DB, { reset: true })
  const vapid = webpush.generateVAPIDKeys()
  const env = {
    ...process.env,
    NODE_ENV: 'production',
    NODE_OPTIONS: `${process.env.NODE_OPTIONS || ''} --import ${path.join(HERE, 'neon-fetch.mjs')}`.trim(),
    LOAD_NEON_PG: pgUrl(DB), LOAD_NEON_RTT_MS: String(RTT), LOAD_NEON_POOL: '50', LOAD_NEON_STATS_PORT: String(PORT + 10),
    DATABASE_URL: 'postgresql://load:load@ep-load.load.invalid/neondb',
    VAPID_PUBLIC_KEY: vapid.publicKey, VAPID_PRIVATE_KEY: vapid.privateKey, VAPID_SUBJECT: 'https://zodiac.example',
    RATE_LIMIT_SECRET: randomBytes(16).toString('hex'), CRON_SECRET: randomBytes(16).toString('hex'),
    NEXTAUTH_URL: BASE, NEXTAUTH_SECRET: randomBytes(16).toString('hex'),
    // Accounts on (the local password-less test sign-in and in-memory store), so /api/me runs its limiter.
    AUTH_TEST_LOGIN: '1', ACCOUNT_STORE: 'memory',
  }
  for (const k of ['GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET', 'VERCEL']) delete env[k]
  server = spawn(path.join(ROOT, 'node_modules/.bin/next'), ['start', '-p', String(PORT)], { cwd: ROOT, env, stdio: ['ignore', 'pipe', 'pipe'] })
  let log = ''
  server.stdout.on('data', (d) => { log += d })
  server.stderr.on('data', (d) => { log += d })
  process.on('exit', () => { try { server.kill() } catch { /* gone */ } })
  try { await waitFor(`${BASE}/api/health`, 60000) } catch (e) { console.error(log); throw e }
  globalThis.__serverLog = () => log
}

// Database work per request: queries the local Neon stand-in answered (each is one HTTP round trip to Neon in production).
const STATS = PORT + 10
const queries = async () => { try { return (await (await fetch(`http://127.0.0.1:${STATS}/`)).json()).queries } catch { return null } }
const measured = async (name, c, o) => {
  const before = await queries()
  const r = await run(name, c, o)
  const after = await queries()
  if (before != null && after != null) r.dbPerReq = +((after - before) / Math.max(1, r.requests)).toFixed(2)
  return r
}
const health = await (await fetch(`${BASE}/api/health?db=1`)).json()
console.log(`# HTTP load test  (${BASE}, db ${health.db}, push ${health.push}, db rtt ${RTT} ms, ${DURATION / 1000} s per run)`)
const results = []
const names = Object.keys(SCENARIOS).filter((n) => !ONLY || ONLY.includes(n) || (ONLY.includes('pages') && n.startsWith('page:')))
console.log('| endpoint | conc | req | req/s | p50 ms | p95 ms | p99 ms | max ms | errors | db q/req | statuses |')
console.log('|---|---|---|---|---|---|---|---|---|---|---|')
const line = (r) => console.log(`| ${r.name}${r.spread ? '' : ' (one address)'} | ${r.c} | ${r.requests} | ${r.rps} | ${r.p50} | ${r.p95} | ${r.p99} | ${r.max} | ${r.errors} (${(r.errorRate * 100).toFixed(2)}%) | ${r.dbPerReq ?? '-'} | ${Object.entries(r.status).map(([k, v]) => `${k}:${v}`).join(' ')} |`)
for (const name of names) {
  for (const c of CS) {
    await fetch(BASE + SCENARIOS[name](0)[0]).catch(() => {}) // warm the route
    const r = await measured(name, c)
    results.push(r); line(r)
  }
}
// The rate limiter under load: one address, more than the limit, at once. Every answer must be the
// expected status or 429 with Retry-After; never a 5xx.
const limiter = []
for (const [name, c] of [['subscribe', 50], ['e', 50], ['opened', 50], ['me', 50]]) {
  if (ONLY && !ONLY.includes(name) && !ONLY.includes('limiter')) continue
  const r = await measured(name, c, { spread: false, durationMs: 5000, maxRequests: 600 })
  limiter.push(r); line(r)
}
const lim = limiter.map((r) => `${r.name}: ${r.rateLimited}/${r.requests} answered 429 (${r.retryAfterOk} with Retry-After), ${r.errors} errors`).join('; ')
if (lim) console.log(`\nrate limiter (one address): ${lim}`)
const out = opt('out', null)
if (out) fs.writeFileSync(out, JSON.stringify({ base: BASE, rtt: RTT, durationMs: DURATION, results, limiter }, null, 2))
if (server) server.kill()
const bad = [...results, ...limiter].some((r) => r.errors > 0) || limiter.some((r) => r.requests > 200 && r.rateLimited === 0)
process.exit(bad ? 1 : 0)
