// Seeds a local database with N push subscriptions shaped like the real audience: mostly Hindi
// and Indian time, some English and Bengali, a few abroad; about half chose a sign; some have
// quiet hours or are paused; a spread of fatigue tiers; morning reminders bunched at the
// default 07:30 (the worst case for one cron tick), sky / week / mantra / log for some.
// Deterministic for a given seed, apart from the push keys (real P-256 keys, so the fake
// sender can do the real payload encryption).
import { createECDH, randomBytes } from 'node:crypto'
import { nextFor } from '../../../lib/push/schedule.js'

const SIGNS = ['aries', 'taurus', 'gemini', 'cancer', 'leo', 'virgo', 'libra', 'scorpio', 'sagittarius', 'capricorn', 'aquarius', 'pisces']
const pick = (r, table) => { let x = r() * table.reduce((s, [, w]) => s + w, 0); for (const [v, w] of table) { if ((x -= w) < 0) return v } return table[0][0] }

export function prng(seed = 1) {
  let a = seed >>> 0
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
}

const LOCALE = [['hi', 60], ['en', 25], ['bn', 15]]
const TZ = [['Asia/Kolkata', 85], ['Asia/Dhaka', 5], ['America/New_York', 4], ['Europe/London', 3], ['Asia/Dubai', 3]]
const MORNING = [['07:30', 80], ['07:00', 6], ['07:15', 4], ['07:45', 4], ['08:00', 6]]
const QUIET = [[null, 65], [['22:00', '07:00'], 30], [['06:00', '07:40'], 5]]
// days since the app was last opened → tier: active, cooling (7+), dormant (21+), win-back (28+), asleep (45+)
const OPENED = [[0.6, 55], [2, 15], [9, 12], [24, 8], [32, 6], [50, 4]]

function keyPool(k) {
  return Array.from({ length: k }, () => {
    const e = createECDH('prime256v1'); e.generateKeys()
    return { p256dh: e.getPublicKey('base64url'), auth: randomBytes(16).toString('base64url') }
  })
}

/**
 * Inserts `n` subscriptions (and their reminders) relative to the simulated clock `t0` (ms).
 * Reminder next_at values are each reminder's next time after `t0 - 5 min` (the previous tick),
 * plus the device's jitter, as saveSubscription would have stored them.
 * `pushBase`: endpoint prefix (an https URL that never resolves, unless a local fake push service is used).
 */
export async function seed(sql, { n, t0, seedValue = 1, pushBase = 'https://push.load.invalid/send/', chunk = 5000 } = {}) {
  const r = prng(seedValue)
  const keys = keyPool(Math.min(64, n))
  const after = t0 - 5 * 60000
  let devices = 0, reminders = 0
  for (let from = 0; from < n; from += chunk) {
    const subs = { endpoint: [], p256dh: [], auth: [], locale: [], tz: [], qs: [], qe: [], paused: [], open: [], sign: [], unopened: [] }
    const rem = []
    const m = Math.min(chunk, n - from)
    for (let j = 0; j < m; j++) {
      const i = from + j
      const k = keys[i % keys.length]
      const tz = pick(r, TZ)
      const quiet = pick(r, QUIET)
      const days = pick(r, OPENED) + r() * 0.3
      subs.endpoint.push(`${pushBase}${i.toString(36)}-${seedValue}`)
      subs.p256dh.push(k.p256dh); subs.auth.push(k.auth)
      subs.locale.push(pick(r, LOCALE)); subs.tz.push(tz)
      subs.qs.push(quiet?.[0] ?? null); subs.qe.push(quiet?.[1] ?? null)
      subs.paused.push(r() < 0.02 ? new Date(t0 + 3 * 86400000).toISOString() : null)
      subs.open.push(new Date(t0 - days * 86400000).toISOString())
      subs.sign.push(r() < 0.5 ? SIGNS[Math.floor(r() * 12)] : null)
      subs.unopened.push(r() < 0.1 ? 6 : Math.floor(r() * 3))
      const kinds = [['morning', pick(r, MORNING)]]
      if (r() < 0.4) kinds.push(['sky', '08:15'])
      if (r() < 0.2) kinds.push(['week', '08:00'])
      if (r() < 0.1) kinds.push(['mantra', '06:30'])
      if (r() < 0.1) kinds.push(['log', '21:00'])
      for (const [kind, time] of kinds) rem.push({ j, kind, time, tz })
    }
    const ids = await sql`
      INSERT INTO push_subscriptions (endpoint, p256dh, auth, locale, tz, quiet_start, quiet_end, paused_until, last_open_at, sign, unopened)
      SELECT * FROM unnest(${subs.endpoint}::text[], ${subs.p256dh}::text[], ${subs.auth}::text[], ${subs.locale}::text[], ${subs.tz}::text[],
        ${subs.qs}::text[], ${subs.qe}::text[], ${subs.paused}::timestamptz[], ${subs.open}::timestamptz[], ${subs.sign}::text[], ${subs.unopened}::smallint[])
      RETURNING id::text, jitter_s`
    // RETURNING follows the unnest order for a plain INSERT … SELECT.
    const sid = [], kind = [], time = [], next = []
    for (const x of rem) {
      const row = ids[x.j]
      sid.push(row.id); kind.push(x.kind); time.push(x.time)
      next.push(new Date(nextFor(x.kind, x.time, x.tz, after - row.jitter_s * 1000).getTime() + row.jitter_s * 1000).toISOString())
    }
    await sql`INSERT INTO push_reminders (subscription_id, kind, local_time, next_at)
      SELECT * FROM unnest(${sid}::uuid[], ${kind}::text[], ${time}::text[], ${next}::timestamptz[])`
    devices += m; reminders += rem.length
  }
  await sql`ANALYZE push_subscriptions`
  await sql`ANALYZE push_reminders`
  return { devices, reminders }
}

export async function truncate(sql) {
  await sql`TRUNCATE push_reminders, push_subscriptions, daily_counts, rate_hits CASCADE`
}
