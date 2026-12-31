// Load test of the push sender (lib/push/server.js sendDue) against a LOCAL Postgres, with a fake
// push service. Never talks to Neon or to a real push service.
//
//   node --import ./tests/alias.mjs tests/load/tick.mjs --n 1000,10000,100000
//
// Options (all optional):
//   --n 1000,10000        subscription counts to test, one run each (fresh tables per run)
//   --db load_db          local database (created and migrated if missing; never 'signpush')
//   --latency 20-200      fake push service latency, ms (uniform)
//   --errors 0.03         share of sends that fail, split evenly between 410, 429 and 500
//   --slow 0.001          share of sends that hang until the request timeout (a stuck push service)
//   --rtt 20              delay added to every database round trip, ms (the HTTP hop to Neon)
//   --ticks 18            cron ticks to simulate, 5 minutes apart, from 07:00 India time
//   --overlap             run two sendDue at once on every tick (a retried or doubled cron call)
//   --no-encrypt          skip the real payload encryption + VAPID signing in the fake sender
//   --concurrency/--batch/--budget  pass through to sendDue (default: the code's own values)
//   --impl lib/push/x.js  load another copy of lib/push/server.js (placed next to it) instead
//   --dump file.json      write every delivered (endpoint, kind) for comparing two runs
//   --explain             print the query plans of the claim, siblings and retention queries
//   --out file.json       write the full results as JSON
import os from 'node:os'
import fs from 'node:fs'
import webpush from 'web-push'
import { prepareDb, pgUrl, shim } from './lib/pg.mjs'
import { seed, truncate, prng } from './lib/seed.mjs'

const args = process.argv.slice(2)
const opt = (name, def) => { const i = args.indexOf(`--${name}`); return i < 0 ? def : (args[i + 1] && !args[i + 1].startsWith('--') ? args[i + 1] : true) }
const flag = (name) => args.includes(`--${name}`)
const NS = String(opt('n', '1000,10000')).split(',').map(Number)
const DB = opt('db', 'load_db')
const [LAT_LO, LAT_HI] = String(opt('latency', '20-200')).split('-').map(Number)
const ERR = Number(opt('errors', 0.03))
const SLOW = Number(opt('slow', 0.001))
const RTT = Number(opt('rtt', 20))
const TICKS = Number(opt('ticks', 18))
const OVERLAP = flag('overlap')
const ENCRYPT = !flag('no-encrypt')
const T0 = Date.parse('2026-12-28T01:30:00Z') // Monday 07:00 in India
const sendOpts = {}
for (const k of ['concurrency', 'batch', 'budget']) if (opt(k, null) != null) sendOpts[k === 'budget' ? 'budgetMs' : k] = Number(opt(k))

process.env.DATABASE_URL ||= 'postgresql://load@127.0.0.1:9/unused' // only pushConfigured(); the harness injects its own client
// --impl lib/push/other.js: test another copy of the sender (e.g. the previous version, for before/after).
const S = await import(opt('impl', null) ? new URL(`../../${opt('impl')}`, import.meta.url).href : '@/lib/push/server.js')
const { localDay } = await import('@/lib/push/policy.js')
const route = fs.readFileSync(new URL('../../app/api/push/cron/route.js', import.meta.url), 'utf8')
const MAX_DURATION_S = Number(route.match(/maxDuration\s*=\s*(\d+)/)?.[1] || 60)

const vapid = webpush.generateVAPIDKeys()
const vapidDetails = { subject: 'https://zodiac.example', publicKey: vapid.publicKey, privateKey: vapid.privateKey }
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

// Outcome of one send, fixed by the device and kind (so two runs of different code can be compared
// send for send); only the latency is random.
const unit = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return (h >>> 0) / 4294967296 }

// The fake push service: real encryption and signing (CPU), then a latency and an outcome.
function makeSender(log, rand) {
  return async (subscription, payload, options) => {
    if (ENCRYPT) webpush.generateRequestDetails(subscription, payload, { ...options, vapidDetails })
    const p = JSON.parse(payload)
    const x = unit(`${subscription.endpoint}|${p.kind}|slow`)
    const limit = options?.timeout || 10000
    if (x < SLOW) { await sleep(limit); throw Object.assign(new Error('Socket timeout'), { statusCode: undefined }) }
    await sleep(LAT_LO + rand() * (LAT_HI - LAT_LO))
    const y = unit(`${subscription.endpoint}|${p.kind}|status`)
    const status = y < ERR / 3 ? 410 : y < (2 * ERR) / 3 ? 429 : y < ERR ? 500 : 201
    log.push({ endpoint: subscription.endpoint, kind: p.kind, merged: p.merged || null, ok: status === 201, status })
    if (status !== 201) throw Object.assign(new Error('Received unexpected response code'), { statusCode: status, body: '' })
    return { statusCode: 201 }
  }
}

function memSampler() {
  let peakRss = 0, peakHeap = 0
  const tick = () => { const m = process.memoryUsage(); peakRss = Math.max(peakRss, m.rss); peakHeap = Math.max(peakHeap, m.heapUsed) }
  tick()
  const h = setInterval(tick, 50)
  return () => { clearInterval(h); tick(); return { peakRssMb: Math.round(peakRss / 1048576), peakHeapMb: Math.round(peakHeap / 1048576) } }
}

async function explain(sql, t) {
  const now = new Date(t).toISOString()
  const plans = {
    claim: `EXPLAIN (ANALYZE, BUFFERS, COSTS OFF) SELECT subscription_id, kind, next_at FROM push_reminders WHERE next_at <= '${now}' ORDER BY next_at LIMIT 1000 FOR UPDATE SKIP LOCKED`,
    retention: `EXPLAIN (ANALYZE, COSTS OFF) SELECT count(*) FROM push_subscriptions WHERE last_open_at < '${new Date(t - 180 * 86400000).toISOString()}'`,
    siblings: `EXPLAIN (ANALYZE, COSTS OFF) SELECT subscription_id, kind, next_at, last_sent_at FROM push_reminders WHERE subscription_id = ANY((SELECT array_agg(id) FROM (SELECT id FROM push_subscriptions LIMIT 1000) x)::uuid[])`,
  }
  const out = {}
  for (const [k, q] of Object.entries(plans)) out[k] = (await sql.raw(q)).rows.map((r) => r['QUERY PLAN']).join('\n')
  return out
}

async function runOne(n) {
  const sql = shim(pgUrl(DB), { rttMs: RTT, max: 10 })
  S.__setDb(sql)
  await truncate(sql)
  const t0s = performance.now()
  const seeded = await seed(sql, { n, t0: T0, seedValue: n })
  const seedMs = Math.round(performance.now() - t0s)
  const log = []
  S.__setSender(makeSender(log, prng(7 * n + 1)))
  const plans = flag('explain') ? await explain(sql, T0 + 35 * 60000) : null
  const ticks = []
  const quiet = console.error
  let pushErrors = 0
  console.error = (...a) => { if (String(a[0]).startsWith('push failed')) pushErrors++; else quiet(...a) }
  try {
    for (let k = 0; k < TICKS; k++) {
      const t = T0 + k * 5 * 60000
      sql.resetStats()
      const before = log.length
      const mem = memSampler()
      const c0 = process.cpuUsage()
      const w0 = performance.now()
      const runs = OVERLAP ? [S.sendDue(t, sendOpts), S.sendDue(t, sendOpts)] : [S.sendDue(t, sendOpts)]
      const res = await Promise.all(runs)
      const wallMs = performance.now() - w0
      const cpu = process.cpuUsage(c0)
      const m = mem()
      const st = res.reduce((a, s) => { for (const [key, v] of Object.entries(s)) if (typeof v === 'number') a[key] = (a[key] || 0) + v; return a }, {})
      const stale = res.reduce((a, s) => a + (s.reasons?.stale || 0), 0)
      const [{ backlog }] = await sql`SELECT count(*)::int AS backlog FROM push_reminders WHERE next_at <= ${new Date(t).toISOString()}`
      ticks.push({
        tick: k, at: new Date(t).toISOString(), ist: localDay(t, 'Asia/Kolkata').key + ' ' + new Date(t + 5.5 * 3600000).toISOString().slice(11, 16),
        wallS: +(wallMs / 1000).toFixed(2), cpuS: +((cpu.user + cpu.system) / 1e6).toFixed(2), claimed: st.due || 0, attempts: log.length - before,
        sent: st.sent || 0, gone: st.gone || 0, failed: st.failed || 0, late: st.late || 0, skipped: st.skipped || 0, quiet: st.quiet || 0, deferred: st.deferred || 0, stale, batches: st.batches || 0,
        rowsPerS: Math.round((st.due || 0) / (wallMs / 1000)), sendsPerS: Math.round((log.length - before) / (wallMs / 1000)),
        queries: sql.stats.queries, dbMs: Math.round(sql.stats.ms), backlog, ...m,
        withinLimit: wallMs / 1000 < MAX_DURATION_S,
      })
    }
  } finally { console.error = quiet }
  // Correctness over the whole simulated window (less than a day): one morning per device, and the daily cap.
  const per = new Map()
  for (const x of log) {
    if (!x.ok) continue
    const e = per.get(x.endpoint) || { morning: 0, total: 0 }
    if (x.kind === 'morning') e.morning++
    e.total++
    per.set(x.endpoint, e)
  }
  const twoMornings = [...per.values()].filter((e) => e.morning > 1).length
  const overCap = [...per.values()].filter((e) => e.total > 2).length
  const [db] = await sql`SELECT count(*) FILTER (WHERE sent_count > 2)::int AS over_cap, count(*)::int AS devices FROM push_subscriptions`
  await sql.end()
  const dump = opt('dump', null)
  if (dump && dump !== true) fs.writeFileSync(dump.replace(/(\.json)?$/, `.${n}.json`), JSON.stringify(log.filter((x) => x.ok).map((x) => `${x.endpoint}|${x.kind}|${x.merged || ''}`).sort()))
  const peak = ticks.reduce((a, b) => (b.wallS > a.wallS ? b : a), ticks[0])
  const mornings = log.filter((x) => x.ok && x.kind === 'morning').length
  const stale = ticks.reduce((a, t) => a + t.stale, 0)
  return { n, seeded, seedMs, maxDurationS: MAX_DURATION_S, ticks, peak, delivered: log.filter((x) => x.ok).length, mornings, stale, attempts: log.length, pushErrorsLogged: pushErrors,
    twoMornings, overCap, dbOverCap: db.over_cap, devicesLeft: db.devices, plans }
}

console.log(`# push tick load test  (node ${process.version}, ${os.cpus().length} cpu, latency ${LAT_LO}-${LAT_HI} ms, errors ${ERR}, slow ${SLOW}, db rtt ${RTT} ms, encrypt ${ENCRYPT}, overlap ${OVERLAP}, opts ${JSON.stringify(sendOpts)})`)
await prepareDb(DB, { reset: true }) // a fresh database each run: the old migrations are not all re-runnable over data
const results = []
for (const n of NS) {
  const r = await runOne(n)
  results.push(r)
  console.log(`\n## N = ${n}  (seeded ${r.seeded.devices} devices / ${r.seeded.reminders} reminders in ${r.seedMs} ms; route maxDuration ${r.maxDurationS} s)`)
  console.log('| tick (IST) | wall s | cpu s | claimed | attempts | sent | gone | failed | late | skipped | stale | deferred | batches | rows/s | sends/s | queries | db ms | backlog | rss MB | <limit |')
  console.log('|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|')
  for (const t of r.ticks) {
    if (!t.claimed && !t.backlog) continue
    console.log(`| ${t.ist.slice(11)} | ${t.wallS} | ${t.cpuS} | ${t.claimed} | ${t.attempts} | ${t.sent} | ${t.gone} | ${t.failed} | ${t.late} | ${t.skipped + t.quiet} | ${t.stale} | ${t.deferred} | ${t.batches} | ${t.rowsPerS} | ${t.sendsPerS} | ${t.queries} | ${t.dbMs} | ${t.backlog} | ${t.peakRssMb} | ${t.withinLimit ? 'yes' : 'NO'} |`)
  }
  console.log(`peak tick ${r.peak.ist.slice(11)}: ${r.peak.wallS} s, ${r.peak.attempts} sends, ${r.peak.late} put back for the next tick; delivered ${r.delivered}/${r.attempts} (${r.mornings} mornings); dropped as more than 30 min late: ${r.stale}; devices with two mornings: ${r.twoMornings}; over the daily cap: ${r.overCap} (db ${r.dbOverCap})`)
  if (r.plans) for (const [k, p] of Object.entries(r.plans)) console.log(`\n${k} plan:\n${p}`)
}
const out = opt('out', null)
if (out && out !== true) fs.writeFileSync(out, JSON.stringify({ opts: { LAT_LO, LAT_HI, ERR, SLOW, RTT, TICKS, OVERLAP, ENCRYPT, sendOpts }, results }, null, 2))
const bad = results.some((r) => r.twoMornings || r.overCap || r.dbOverCap)
process.exit(bad ? 1 : 0)
