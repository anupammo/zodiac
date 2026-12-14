// Server-only push notification logic (Node runtime): storage, sending, scheduling.
// Stores no names or health data: only the browser's push address and keys,
// language, timezone and the reminder times the person chose.
import { neon } from '@neondatabase/serverless'
import webpush from 'web-push'
import { timingSafeEqual } from 'node:crypto'
import en from '@/messages/en.json'
import hi from '@/messages/hi.json'
import bn from '@/messages/bn.json'
import { localePath, siteUrl } from '@/lib/site'
import { nextFor, isValidTimeZone, REMINDER_KINDS, LEGACY_KINDS, TIME_RE, inQuiet, localTimeIn } from './schedule'
import { skyEvents, skyEventsOn } from '@/lib/astro'

const MESSAGES = { en, hi, bn }
const LOCALES = Object.keys(MESSAGES)
const STALE_MS = 30 * 60 * 1000 // a reminder more than 30 min late is skipped, not sent

export function pushConfigured() {
  return Boolean(process.env.DATABASE_URL && process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY)
}

let vapidReady = false
function vapid() {
  if (!vapidReady) {
    webpush.setVapidDetails(process.env.VAPID_SUBJECT || siteUrl, process.env.VAPID_PUBLIC_KEY, process.env.VAPID_PRIVATE_KEY)
    vapidReady = true
  }
  return webpush
}
const db = () => neon(process.env.DATABASE_URL)

// ── Validation ──────────────────────────────────────────────────────────────
export function parseSubscriptionRequest(body) {
  const sub = body?.subscription
  const endpoint = sub?.endpoint
  const p256dh = sub?.keys?.p256dh
  const auth = sub?.keys?.auth
  if (typeof endpoint !== 'string' || !endpoint.startsWith('https://') || endpoint.length > 1024) return { error: 'invalid endpoint' }
  if (typeof p256dh !== 'string' || p256dh.length > 200 || typeof auth !== 'string' || auth.length > 100) return { error: 'invalid keys' }
  const locale = LOCALES.includes(body.locale) ? body.locale : 'en'
  if (!isValidTimeZone(body.tz)) return { error: 'invalid timezone' }
  if (!Array.isArray(body.reminders) || body.reminders.length > REMINDER_KINDS.length + LEGACY_KINDS.length) return { error: 'invalid reminders' }
  const reminders = []
  for (const r of body.reminders) {
    if (LEGACY_KINDS.includes(r?.kind)) continue
    if (!REMINDER_KINDS.includes(r?.kind) || !TIME_RE.test(r?.time || '')) return { error: 'invalid reminder' }
    if (!reminders.some((x) => x.kind === r.kind)) reminders.push({ kind: r.kind, time: r.time })
  }
  let quiet = null
  if (body.quiet != null) {
    if (!TIME_RE.test(body.quiet?.start || '') || !TIME_RE.test(body.quiet?.end || '')) return { error: 'invalid quiet hours' }
    quiet = { start: body.quiet.start, end: body.quiet.end }
  }
  return { value: { endpoint, p256dh, auth, locale, tz: body.tz, reminders, quiet } }
}

// ── Storage ─────────────────────────────────────────────────────────────────
export async function saveSubscription({ endpoint, p256dh, auth, locale, tz, reminders, quiet = null }, now = Date.now()) {
  const sql = db()
  const [row] = await sql`
    INSERT INTO push_subscriptions (endpoint, p256dh, auth, locale, tz, quiet_start, quiet_end)
    VALUES (${endpoint}, ${p256dh}, ${auth}, ${locale}, ${tz}, ${quiet?.start || null}, ${quiet?.end || null})
    ON CONFLICT (endpoint) DO UPDATE SET p256dh = EXCLUDED.p256dh, auth = EXCLUDED.auth,
      locale = EXCLUDED.locale, tz = EXCLUDED.tz, quiet_start = EXCLUDED.quiet_start, quiet_end = EXCLUDED.quiet_end, updated_at = now()
    RETURNING id`
  const kinds = reminders.map((r) => r.kind)
  const times = reminders.map((r) => r.time)
  const next = reminders.map((r) => nextFor(r.kind, r.time, tz, now).toISOString())
  await sql.transaction([
    sql`DELETE FROM push_reminders WHERE subscription_id = ${row.id}`,
    sql`INSERT INTO push_reminders (subscription_id, kind, local_time, next_at)
        SELECT ${row.id}, k, t, n FROM unnest(${kinds}::text[], ${times}::text[], ${next}::timestamptz[]) AS x(k, t, n)`,
  ])
  return { id: row.id, reminders: reminders.length }
}

/** Pause every reminder for this browser until `until` (Date) or resume (null). */
export async function setPause(endpoint, until) {
  const rows = await db()`UPDATE push_subscriptions SET paused_until = ${until ? until.toISOString() : null}, updated_at = now() WHERE endpoint = ${endpoint} RETURNING 1`
  return rows.length > 0
}

export async function deleteSubscription(endpoint) {
  const rows = await db()`DELETE FROM push_subscriptions WHERE endpoint = ${endpoint} RETURNING id`
  return rows.length > 0
}

// ── Sending ─────────────────────────────────────────────────────────────────
// Text for a sky event push ("Mercury turns retrograde today"), or null.
export function skyText(event, locale) {
  const a = (MESSAGES[locale] || en).astro
  const fill = (s, v) => s.replace(/\{(\w+)\}/g, (_, k) => v[k] ?? '')
  const vars = { when: a.push.today, planet: event.body ? a.planets[event.body] : '', kind: event.kind ? a.eclipseKind[event.kind] : '' }
  const title = fill(a.push[event.type], vars)
  return { title: title.charAt(0).toUpperCase() + title.slice(1), body: a.push.body }
}

function payloadFor(kind, locale, sky = null) {
  const m = MESSAGES[locale] || en
  const text = kind === 'test' ? { title: m.app.pushTestTitle, body: m.app.pushTestBody } : sky ? skyText(sky, locale) : m.reminders[kind]
  const path = kind === 'recap' ? '/achievements' : kind === 'sky' ? '/panchang' : '/today'
  const hash = kind === 'recap' ? '#week' : kind === 'sky' ? '#sky' : kind === 'week' ? '#guide' : ''
  return JSON.stringify({ kind, title: text.title, body: text.body, url: `${localePath(locale, path)}?source=push-${kind}${hash}`, tag: `zodiacsign-${kind}`, lang: locale })
}

async function send(row, kind, sky = null) {
  try {
    await vapid().sendNotification({ endpoint: row.endpoint, keys: { p256dh: row.p256dh, auth: row.auth } }, payloadFor(kind, row.locale, sky), { TTL: 3600, urgency: 'normal' })
    return 'sent'
  } catch (e) {
    // 404/410: the browser has dropped this subscription; forget it.
    if (e.statusCode === 404 || e.statusCode === 410) { await deleteSubscription(row.endpoint); return 'gone' }
    console.error('push failed', e.statusCode, (e.body || e.message || '').slice(0, 200))
    return 'failed'
  }
}

export async function sendTest(endpoint) {
  const sql = db()
  const [row] = await sql`
    UPDATE push_subscriptions SET last_test_at = now()
    WHERE endpoint = ${endpoint} AND (last_test_at IS NULL OR last_test_at < now() - interval '20 seconds')
    RETURNING endpoint, p256dh, auth, locale`
  if (!row) {
    const exists = await sql`SELECT 1 FROM push_subscriptions WHERE endpoint = ${endpoint}`
    return exists.length ? 'rate-limited' : 'unknown'
  }
  return send(row, 'test')
}

/** Send every reminder that is due. Safe to run concurrently: each row is claimed before sending. */
export async function sendDue(now = Date.now()) {
  const sql = db()
  const due = await sql`
    SELECT r.subscription_id, r.kind, r.local_time, r.next_at, s.endpoint, s.p256dh, s.auth, s.locale, s.tz,
      s.quiet_start, s.quiet_end, s.paused_until
    FROM push_reminders r JOIN push_subscriptions s ON s.id = r.subscription_id
    WHERE r.next_at <= ${new Date(now).toISOString()} ORDER BY r.next_at LIMIT 500`
  const stats = { due: due.length, sent: 0, skipped: 0, quiet: 0, gone: 0, failed: 0 }
  const work = []
  let sky = null // computed once per run, only if a sky reminder is due
  for (const row of due) {
    const next = nextFor(row.kind, row.local_time, row.tz, now).toISOString()
    const claimed = await sql`
      UPDATE push_reminders SET next_at = ${next}, last_sent_at = now()
      WHERE subscription_id = ${row.subscription_id} AND kind = ${row.kind} AND next_at = ${row.next_at}
      RETURNING 1`
    if (!claimed.length) continue
    if (LEGACY_KINDS.includes(row.kind)) { stats.skipped++; continue }
    if (now - new Date(row.next_at).getTime() > STALE_MS) { stats.skipped++; continue }
    // Paused or inside the person's quiet hours: skip this one, keep the schedule.
    if ((row.paused_until && new Date(row.paused_until).getTime() > now) || inQuiet(localTimeIn(now, row.tz), row.quiet_start, row.quiet_end)) { stats.quiet++; continue }
    let event = null
    if (row.kind === 'sky') {
      // Only on days with a retrograde station or an eclipse; otherwise stay silent.
      sky = sky || skyEvents(new Date(now - 1.5 * 86400000), 4)
      event = skyEventsOn(now, row.tz, sky)[0]
      if (!event) { stats.skipped++; continue }
    }
    work.push(send(row, row.kind, event).then((r) => { stats[r === 'sent' ? 'sent' : r === 'gone' ? 'gone' : 'failed']++ }))
  }
  await Promise.all(work)
  return stats
}

export function authorizedCron(request) {
  const expected = process.env.CRON_SECRET
  const got = (request.headers.get('authorization') || '').replace(/^Bearer\s+/i, '')
  if (!expected || !got || got.length !== expected.length) return false
  return timingSafeEqual(Buffer.from(got), Buffer.from(expected))
}
