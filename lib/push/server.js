// Server-only push notification logic (Node runtime): storage, sending, scheduling.
// Stores no names or health data: only the browser's push address and keys,
// language, timezone, the reminder times the person chose, per-device delivery
// counters (last open, unopened in a row, sent today, last push, win-back) and, only
// if the person turned on a reminder for a remembered sign, that sun sign's slug
// (one of twelve; ./signText.js writes that sign's morning line).
// A device where the app hasn't been opened for 180 days is deleted.
// The rules for when a due reminder is really sent live in ./policy.js.
import { neon } from '@neondatabase/serverless'
import webpush from 'web-push'
import { timingSafeEqual } from 'node:crypto'
import en from '@/messages/en.json'
import hi from '@/messages/hi.json'
import bn from '@/messages/bn.json'
import { localePath, siteUrl } from '@/lib/site'
import { nextFor, isValidTimeZone, REMINDER_KINDS, LEGACY_KINDS, TIME_RE } from './schedule'
import { decideGroup, localDay, monthAheadDay, tierOf, TIERS, ttlFor, urgencyFor, topicFor, jitterFor, PUSH_KINDS, ASLEEP_DAYS, STALE_MS } from './policy'
import { skyEvents, alertsOn } from '@/lib/astro'
import { SIGN_SLUGS } from '@/lib/signSlugs'
import { signMorning } from './signText'
import { scheduleChanged, staleLimitFor } from './wake'

const MESSAGES = { en, hi, bn }
const LOCALES = Object.keys(MESSAGES)
const LEASE_MS = 10 * 60 * 1000 // a claimed row is hidden this long, in case the run dies before writing back
const BATCH = 1000
const POOL = 128 // sends in flight; tests/load: 64 → ~450/s, 128 → ~850/s, 256 → ~1300/s with 20–200 ms push latency
const BUDGET_MS = 45000
const SEND_TIMEOUT_MS = 10000 // one push service that never answers must not hold the whole run
const RETENTION_DAYS = 180 // devices where the app hasn't been opened for this long are deleted
const SLEEP_MS = 6 * 86400000 // asleep devices: look again in about a week (an open wakes them at once)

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

// Test-only injection points (a local Postgres stand-in and a fake push service).
let testDb = null
let testSender = null
export function __setDb(sql) { testDb = sql }
export function __setSender(fn) { testSender = fn }
const db = () => testDb || neon(process.env.DATABASE_URL)
/** The push database client (the cron route's sleep gate reads the next wake through it). */
export const pushDb = () => db()
const deliver = (subscription, payload, options) => (testSender ? testSender(subscription, payload, options) : vapid().sendNotification(subscription, payload, options))

// ── Validation ──────────────────────────────────────────────────────────────
export const validEndpoint = (endpoint) => typeof endpoint === 'string' && endpoint.startsWith('https://') && endpoint.length <= 1024
export const validSign = (sign) => SIGN_SLUGS.includes(sign)

/** The optional `sign` field: absent → undefined (keep what is stored), null → clear, a slug → set. */
export function parseSign(body) {
  if (!body || !Object.prototype.hasOwnProperty.call(body, 'sign') || body.sign === undefined) return { value: undefined }
  if (body.sign === null) return { value: null }
  return validSign(body.sign) ? { value: body.sign } : { error: 'invalid sign' }
}

export function parseSubscriptionRequest(body) {
  const sub = body?.subscription
  const endpoint = sub?.endpoint
  const p256dh = sub?.keys?.p256dh
  const auth = sub?.keys?.auth
  if (!validEndpoint(endpoint)) return { error: 'invalid endpoint' }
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
  const sign = parseSign(body)
  if (sign.error) return { error: sign.error }
  return { value: { endpoint, p256dh, auth, locale, tz: body.tz, reminders, quiet, sign: sign.value } }
}

/** Small JSON body from fetch or navigator.sendBeacon (text/plain). Returns null when unreadable. */
export async function readSmallJson(request, max = 2048) {
  try {
    const text = await request.text()
    if (text.length > max) return null
    const body = JSON.parse(text)
    return body && typeof body === 'object' ? body : null
  } catch { return null }
}

// ── Storage ─────────────────────────────────────────────────────────────────
// Next send time for a reminder, shifted by the device's stable jitter. `afterMs` is compared
// with the unshifted time: after a send pass `now` (never today again); when saving
// settings pass `now - jitter` so a reminder whose shifted time is still ahead keeps today.
const nextAt = (kind, time, tz, afterMs, jitterS) => new Date(nextFor(kind, time, tz, afterMs).getTime() + jitterS * 1000)

export async function saveSubscription({ endpoint, p256dh, auth, locale, tz, reminders, quiet = null, sign = undefined }, now = Date.now()) {
  const sql = db()
  const nowIso = new Date(now).toISOString()
  // Changing settings means the app is open on this device: it counts as an open. Turning
  // reminders on for the first time does not, or the first morning reminder (promised by the
  // "All set" message) would be skipped as "already came": a new device starts as opened yesterday.
  const firstIso = new Date(now - 86400000).toISOString()
  // `sign` undefined (Today's saves send none) keeps the stored sign; null clears it.
  const setSign = sign !== undefined
  const signValue = validSign(sign) ? sign : null
  const [row] = await sql`
    INSERT INTO push_subscriptions (endpoint, p256dh, auth, locale, tz, quiet_start, quiet_end, jitter_s, last_open_at, unopened, sign)
    VALUES (${endpoint}, ${p256dh}, ${auth}, ${locale}, ${tz}, ${quiet?.start || null}, ${quiet?.end || null}, ${jitterFor(endpoint)}, ${firstIso}, 0, ${signValue}::text)
    ON CONFLICT (endpoint) DO UPDATE SET p256dh = EXCLUDED.p256dh, auth = EXCLUDED.auth,
      locale = EXCLUDED.locale, tz = EXCLUDED.tz, quiet_start = EXCLUDED.quiet_start, quiet_end = EXCLUDED.quiet_end,
      last_open_at = ${nowIso}, unopened = 0, updated_at = now(),
      sign = CASE WHEN ${setSign}::boolean THEN EXCLUDED.sign ELSE push_subscriptions.sign END
    RETURNING id, coalesce(jitter_s, 0) AS jitter_s, sign`
  const jitter = Number(row.jitter_s) || 0
  const kinds = reminders.map((r) => r.kind)
  const times = reminders.map((r) => r.time)
  const next = reminders.map((r) => nextAt(r.kind, r.time, tz, now - jitter * 1000, jitter).toISOString())
  // Upsert (not delete + insert) so today's "already sent" marks survive a settings change.
  await sql.transaction([
    sql`DELETE FROM push_reminders WHERE subscription_id = ${row.id} AND NOT (kind = ANY(${kinds}::text[]))`,
    sql`INSERT INTO push_reminders (subscription_id, kind, local_time, next_at)
        SELECT ${row.id}, k, t, n FROM unnest(${kinds}::text[], ${times}::text[], ${next}::timestamptz[]) AS x(k, t, n)
        ON CONFLICT (subscription_id, kind) DO UPDATE SET local_time = EXCLUDED.local_time, next_at = EXCLUDED.next_at`,
  ])
  // A new or moved reminder time can be sooner than the sleep gate's next wake (./wake.js).
  scheduleChanged('subscribe')
  return { id: row.id, reminders: reminders.length, sign: row.sign ?? null }
}

/**
 * Sets (a slug) or clears (null) the sun sign of an existing subscription. Touches nothing
 * else: not the reminders, not the counters (it is not an "open"). Returns the stored sign,
 * or undefined when no row has this endpoint.
 */
export async function setSign(endpoint, sign) {
  const rows = await db()`UPDATE push_subscriptions SET sign = ${validSign(sign) ? sign : null}::text, updated_at = now() WHERE endpoint = ${endpoint} RETURNING sign`
  return rows.length ? rows[0].sign ?? null : undefined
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

/** The app was opened on this device: back to the active tier. Returns the device's locale, or null if unknown. */
export async function markSeen(endpoint, now = Date.now()) {
  const sql = db()
  const rows = await sql`
    UPDATE push_subscriptions s SET last_open_at = ${new Date(now).toISOString()}, unopened = 0
    FROM (SELECT id, last_open_at AS prev FROM push_subscriptions WHERE endpoint = ${endpoint}) o
    WHERE s.id = o.id
    RETURNING s.id::text AS sid, s.locale, s.tz, coalesce(s.jitter_s, 0) AS jitter_s, o.prev`
  const row = rows[0]
  if (!row) return null
  // Back from asleep: its reminders were parked a week ahead; bring them back to their next time.
  const prev = msOf(row.prev)
  if (prev != null && now - prev >= ASLEEP_DAYS * 86400000) {
    const tz = isValidTimeZone(row.tz) ? row.tz : 'UTC'
    const jitter = Number(row.jitter_s) || 0
    const rem = await sql`SELECT kind, local_time FROM push_reminders WHERE subscription_id = ${row.sid}::uuid`
    const live = rem.filter((r) => REMINDER_KINDS.includes(r.kind) && TIME_RE.test(r.local_time || ''))
    if (live.length) {
      await sql`
        UPDATE push_reminders r SET next_at = u.n
        FROM unnest(${live.map((r) => r.kind)}::text[], ${live.map((r) => nextAt(r.kind, r.local_time, tz, now - jitter * 1000, jitter).toISOString())}::timestamptz[]) AS u(kind, n)
        WHERE r.subscription_id = ${row.sid}::uuid AND r.kind = u.kind`
      scheduleChanged('awake') // parked a week ahead, now due at their next time: maybe sooner than the gate's next wake
    }
  }
  return row.locale ?? null
}

// ── Counters (daily totals only; see docs/PUSH_STRATEGY.md §8) ──────────────
const utcDay = (now) => new Date(now).toISOString().slice(0, 10)

/** Adds `counts` (Map "event|locale|bucket" → n) to daily_counts in one statement. */
export async function addCounts(counts, now = Date.now()) {
  if (!counts.size) return
  const ev = [], lo = [], bu = [], ns = []
  for (const [k, n] of counts) {
    const [e, l, b] = k.split('|')
    ev.push(e); lo.push(LOCALES.includes(l) ? l : 'en'); bu.push(b.slice(0, 32)); ns.push(n)
  }
  await db()`
    INSERT INTO daily_counts (day, event, locale, bucket, n)
    SELECT ${utcDay(now)}::date, e, l, b, sum(n)::int
    FROM unnest(${ev}::text[], ${lo}::text[], ${bu}::text[], ${ns}::int[]) AS x(e, l, b, n)
    GROUP BY e, l, b
    ON CONFLICT (day, event, locale, bucket) DO UPDATE SET n = daily_counts.n + EXCLUDED.n`
}
const bump = (counts, event, locale, bucket, n = 1) => {
  const k = `${event}|${locale}|${bucket}`
  counts.set(k, (counts.get(k) || 0) + n)
}

// A sign subscriber's morning (the worker sends v: 'sign' when it showed the sign line, 'profile'
// when the device's own profile line replaced it) also counts as `morning-sign`, the same set of
// mornings as push_sent morning-sign, so open / sent is their open rate; those that showed the
// profile line count once more as `morning-sign-profile` (to split opens and dismissals by line).
export const variantOf = (v) => (v === 'sign' || v === 'profile' ? v : null)
const withVariant = (event, locale, kind, v) => {
  const m = new Map([[`${event}|${locale}|${kind}`, 1]])
  if (variantOf(v) && kind === 'morning') m.set(`${event}|${locale}|morning-sign`, 1)
  if (v === 'profile' && kind === 'morning') m.set(`${event}|${locale}|morning-sign-profile`, 1)
  return m
}
/** A notification was tapped (from the service worker): reset fatigue, count the open by kind. */
export async function recordOpen(endpoint, kind, locale = 'en', now = Date.now(), v = null) {
  const known = validEndpoint(endpoint) ? await markSeen(endpoint, now) : null
  await addCounts(withVariant('push_open', known || locale, kind, v), now)
}
/** A notification was dismissed without a tap. Counter only. */
export async function recordClose(kind, locale = 'en', now = Date.now(), v = null) {
  await addCounts(withVariant('push_close', locale, kind, v), now)
}
export const pushKindValid = (kind) => PUSH_KINDS.includes(kind)
export const localeOr = (l) => (LOCALES.includes(l) ? l : 'en')

// ── Messages ────────────────────────────────────────────────────────────────
const FESTIVALS = ['ekadashi', 'purnima', 'amavasya', 'sankranti']
const tithiName = (a, t) => a.names.tithi[t === 29 ? 15 : t % 15]
const shortSign = (a, s) => String(a.rashi[s] || '').replace(/\s*\(.*\)\s*$/, '')

/** Text for a sky push ("Mercury turns retrograde today", "Ekadashi today"). */
export function skyText(event, locale) {
  const a = (MESSAGES[locale] || en).astro
  const fill = (s, v) => s.replace(/\{(\w+)\}/g, (_, k) => v[k] ?? '')
  const vars = {
    when: a.push.today,
    planet: event.body ? a.planets[event.body] : '',
    kind: event.kind ? a.eclipseKind[event.kind] : '',
    name: event.tithi != null ? tithiName(a, event.tithi) : '',
    sign: event.sign != null ? shortSign(a, event.sign) : '',
  }
  const template = event.type === 'sankranti' && event.sign === 9 ? a.push.makar : a.push[event.type]
  const title = fill(template, vars)
  return { title: title.charAt(0).toUpperCase() + title.slice(1), body: FESTIVALS.includes(event.type) ? a.push.festivalBody : a.push.body }
}

const ROUTES = { recap: ['/achievements', '#week'], sky: ['/panchang', '#sky'], week: ['/today', '#guide'], winback: ['/today', '#guide'] }

/**
 * Notification payload. Declarative Web Push shape (web_push: 8030) so Safari can show it
 * without running the service worker, plus the flat fields older workers read.
 * Sign subscribers (docs/PUSH.md "Sign reminders"): with `sign` (a valid slug) and `signText`
 * (./signText.js), the morning body is that sign's line and the link opens the horoscope page
 * for that sign and day; `profile_url` is where a device that shows its own profile line goes.
 * The win-back links to the sign's month. Without a valid sign the payload is exactly as before.
 */
export function payloadFor(kind, locale, { sky = null, merge = null, sign = null, signText = null } = {}) {
  const m = MESSAGES[locale] || en
  const forSign = validSign(sign) && ((kind === 'morning' && signText?.body) || kind === 'winback')
  let text
  if (kind === 'test') text = { title: m.app.pushTestTitle, body: m.app.pushTestBody }
  else if (kind === 'sky' && sky) text = skyText(sky, locale)
  else if (forSign && kind === 'morning') text = { title: merge === 'sky' && sky ? skyText(sky, locale).title : signText.title, body: signText.body }
  else if (merge === 'sky' && sky) text = { title: skyText(sky, locale).title, body: m.reminders.morning.body } // sky line leads
  else text = m.reminders[kind]
  const [path, hash] = ROUTES[kind] || ['/today', '']
  let url = `${localePath(locale, path)}?source=push-${kind}${hash}`
  let profileUrl = null
  if (forSign) {
    url = kind === 'morning' && signText.month
      ? `${localePath(locale, `/horoscope/${signText.year}/${sign}`)}?source=push-month#${signText.month}`
      : kind === 'morning'
      ? `${localePath(locale, '/horoscope')}?sign=${sign}&day=${signText.key}&source=push-morning`
      : `${localePath(locale, '/horoscope')}?sign=${sign}&period=monthly&source=push-winback`
    profileUrl = `${localePath(locale, path)}?source=push-${kind}${hash}`
  }
  const tag = `zodiacsign-${kind}`
  const out = {
    web_push: 8030,
    notification: { title: text.title, body: text.body, navigate: `${siteUrl}${url}`, lang: locale, tag, silent: false },
    mutable: true, // our worker may still personalise it
    kind, title: text.title, body: text.body, url, tag, lang: locale,
  }
  if (merge) out.merged = merge
  if (kind === 'morning' || kind === 'sky') out.app_badge = 1
  if (forSign) { out.sign = sign; out.profile_url = profileUrl }
  return out
}

export const pushOptions = (kind, now, tz) => ({ TTL: ttlFor(kind, now, tz), urgency: urgencyFor(kind), topic: topicFor(kind), timeout: SEND_TIMEOUT_MS })

async function send(row, kind, payload, options) {
  const limit = options?.timeout || SEND_TIMEOUT_MS
  let timer
  try {
    // web-push destroys the socket after options.timeout; the race is a backstop for anything that ignores it.
    const late = new Promise((_, reject) => { timer = setTimeout(() => reject(Object.assign(new Error('push timeout'), { statusCode: 0 })), limit + 1000) })
    await Promise.race([deliver({ endpoint: row.endpoint, keys: { p256dh: row.p256dh, auth: row.auth } }, JSON.stringify(payload), options), late])
    return 'sent'
  } catch (e) {
    // 404/410: the browser has dropped this subscription; forget it.
    if (e.statusCode === 404 || e.statusCode === 410) return 'gone'
    console.error('push failed', e.statusCode, String(e.body || e.message || '').slice(0, 200))
    return 'failed'
  } finally {
    clearTimeout(timer)
  }
}

export async function sendTest(endpoint) {
  const sql = db()
  const [row] = await sql`
    UPDATE push_subscriptions SET last_test_at = now()
    WHERE endpoint = ${endpoint} AND (last_test_at IS NULL OR last_test_at < now() - interval '20 seconds')
    RETURNING endpoint, p256dh, auth, locale, tz`
  if (!row) {
    const exists = await sql`SELECT 1 FROM push_subscriptions WHERE endpoint = ${endpoint}`
    return exists.length ? 'rate-limited' : 'unknown'
  }
  const result = await send(row, 'test', payloadFor('test', row.locale), pushOptions('test', Date.now(), row.tz))
  if (result === 'gone') await deleteSubscription(endpoint)
  return result
}

/**
 * Run `fn` over items that `next()` hands out in batches, with at most `n` in flight. `next()`
 * resolves to an array (possibly empty) or to null when there is nothing more; it is called again
 * as soon as no more than `low` items are waiting (default `n`), so the next batch is ready before
 * the slowest items of this one end, and never twice at once. No item starts after `deadline` (ms epoch).
 * Returns { notStarted, error }: the items that never started, and what `next()` threw, if anything.
 */
export async function stream(next, n, fn, deadline = Infinity, low = n) {
  const queue = []
  let exhausted = false
  let refilling = null
  let error = null
  const refill = () => (refilling ||= (async () => {
    try {
      if (Date.now() > deadline) { exhausted = true; return }
      const items = await next()
      if (items == null) exhausted = true
      else queue.push(...items)
    } catch (e) { error = e; exhausted = true }
  })().finally(() => { refilling = null }))
  const worker = async () => {
    for (;;) {
      if (!exhausted && queue.length <= low) refill()
      if (!queue.length) {
        if (refilling) { await refilling; continue }
        if (!exhausted) continue
        return
      }
      if (Date.now() > deadline) return
      await fn(queue.shift())
    }
  }
  await Promise.all(Array.from({ length: Math.max(1, n) }, worker))
  if (refilling) await refilling
  return { notStarted: queue.splice(0), error }
}

const msOf = (v) => (v == null ? null : new Date(v).getTime())

/** Claim up to `batch` due reminders: hide them behind a short lease and return them with their device. */
async function claim(sql, now, batch) {
  return sql`
    UPDATE push_reminders r SET next_at = ${new Date(now + LEASE_MS).toISOString()}
    FROM (SELECT subscription_id, kind, next_at FROM push_reminders
          WHERE next_at <= ${new Date(now).toISOString()} ORDER BY next_at LIMIT ${batch} FOR UPDATE SKIP LOCKED) d,
         push_subscriptions s
    WHERE r.subscription_id = d.subscription_id AND r.kind = d.kind AND s.id = r.subscription_id
    RETURNING r.subscription_id::text AS sid, r.kind, r.local_time, d.next_at AS due_at, r.last_sent_at AS prev_sent,
      s.endpoint, s.p256dh, s.auth, s.locale, s.tz, s.sign, s.quiet_start, s.quiet_end, s.paused_until,
      s.last_open_at, s.unopened, to_char(s.sent_day, 'YYYY-MM-DD') AS sent_day, s.sent_count, s.last_push_at, s.winback_at,
      coalesce(s.jitter_s, 0) AS jitter_s, coalesce((extract(epoch FROM s.last_push_at) * 1000)::bigint, 0)::text AS push_ms`
}

/**
 * Send every reminder that is due, applying the caps, tiers and merge in ./policy.js.
 * Claims in batches of 1000 (FOR UPDATE SKIP LOCKED), so overlapping runs never take
 * the same row; a device's state is written with a compare-and-set on last_push_at, so
 * two runs can't both send to one device inside the 90-minute gap either.
 * Sends stream through one pool: the next batch is claimed and decided while the last sends of
 * the current one are still in flight, so one slow push service holds up one slot, not the run.
 * Each request has a 10 s timeout and no new request starts once the ~45 s budget is spent;
 * reminders that never started go back in the queue, and a delivery that failed doesn't count
 * against the device's caps. Counters are written as each batch finishes.
 * opts: { budgetMs, batch, concurrency, timeoutMs } (tests shorten them). `now` fixes the clock for every batch.
 * opts.grace ({ since, before } from ./wake.js graceFor): rows the sleep gate may have held back can go out
 * up to GRACE_STALE_MS late instead of 30 minutes (counted as `graced` when that was needed).
 */
export async function sendDue(now = null, opts = {}) {
  const { budgetMs = BUDGET_MS, batch = BATCH, concurrency = POOL, timeoutMs = SEND_TIMEOUT_MS, grace = null } = opts
  const sql = db()
  const started = Date.now()
  const deadline = started + budgetMs
  const stats = { due: 0, sent: 0, sign: 0, skipped: 0, quiet: 0, deferred: 0, gone: 0, failed: 0, late: 0, graced: 0, pruned: 0, batches: 0, reasons: {} }
  const signMemo = new Map() // slug|locale|local day → that sign's morning line (or null), once per run
  const counts = new Map()
  const flush = async () => {
    if (!counts.size) return
    const c = new Map(counts)
    counts.clear()
    try { await addCounts(c, now ?? Date.now()) } catch (e) { console.error('push counters failed', e.message) }
  }
  let sky = null // eclipses and stations, computed once per run
  const alerts = new Map() // tz|day → today's sky alerts (festivals depend on the zone)
  const alertFor = (t, tz) => {
    const key = `${tz}|${localDay(t, tz).key}`
    if (!alerts.has(key)) {
      sky = sky || skyEvents(new Date(t - 1.5 * 86400000), 4)
      alerts.set(key, alertsOn(t, tz, sky)[0] || null)
    }
    return alerts.get(key)
  }

  // Retention: a device where the app hasn't been opened for 180 days is forgotten.
  try {
    const cutoff = new Date((now ?? Date.now()) - RETENTION_DAYS * 86400000).toISOString()
    const [p] = await sql`WITH d AS (DELETE FROM push_subscriptions WHERE last_open_at < ${cutoff} RETURNING 1) SELECT count(*)::int AS n FROM d`
    stats.pruned = Number(p?.n) || 0
  } catch (e) { console.error('push retention failed', e.message) }

  const skip = (r, reason, kind) => {
    stats.reasons[reason] = (stats.reasons[reason] || 0) + 1
    if (reason === 'quiet') stats.quiet++
    else stats.skipped++
    if (reason !== 'none' && reason !== 'legacy') bump(counts, 'push_skip', r.locale, `${reason}-${kind}`)
  }

  // Decide every claimed row, write the device and reminder state, and return the sends
  // to make (as a batch: { tIso, devices, go, pending, failed, gone }), or null when there are none.
  async function prepare(t, rows) {
    const tIso = new Date(t).toISOString()
    // Everything else this device has turned on (for the merge, "sky already sent today" and when the morning is due).
    const ids = [...new Set(rows.map((r) => r.sid))]
    const siblings = await sql`SELECT subscription_id::text AS sid, kind, next_at, last_sent_at FROM push_reminders WHERE subscription_id = ANY(${ids}::uuid[])`
    const byDevice = new Map()
    for (const s of siblings) {
      if (!byDevice.has(s.sid)) byDevice.set(s.sid, [])
      byDevice.get(s.sid).push(s)
    }
    const groups = new Map()
    for (const r of rows) {
      if (!groups.has(r.sid)) groups.set(r.sid, [])
      groups.get(r.sid).push(r)
    }

    const writes = new Map() // sid|kind → reminder row update: next_at and/or last_sent_at
    const devices = new Map() // sid → push_subscriptions update for a device that gets a notification
    const sends = []

    for (const [sid, due] of groups) {
      const d0 = due[0]
      const tz = isValidTimeZone(d0.tz) ? d0.tz : 'UTC'
      const jitter = Number(d0.jitter_s) || 0
      const sibs = byDevice.get(sid) || []
      const kinds = sibs.map((s) => s.kind)
      const skyRow = sibs.find((s) => s.kind === 'sky')
      const morningRow = sibs.find((s) => s.kind === 'morning')
      const today = localDay(t, tz).key
      const needSky = kinds.includes('sky') && due.some((r) => r.kind === 'sky' || r.kind === 'morning')
      const base = {
        nowMs: t, tz, kinds, jitterMs: jitter * 1000,
        quiet: d0.quiet_start && d0.quiet_end ? { start: d0.quiet_start, end: d0.quiet_end } : null,
        pausedUntil: msOf(d0.paused_until),
        skySentToday: Boolean(skyRow?.last_sent_at) && localDay(msOf(skyRow.last_sent_at), tz).key === today,
        skyEvent: needSky ? alertFor(t, tz) : null,
        // A morning due in this same tick merges inside decideGroup; otherwise a sky alert may wait for it.
        morningDueAt: morningRow && !due.some((r) => r.kind === 'morning') ? msOf(morningRow.next_at) : null,
        state: {
          sentDay: d0.sent_day, sentCount: Number(d0.sent_count) || 0, lastPushAt: msOf(d0.last_push_at),
          lastOpenAt: msOf(d0.last_open_at), unopened: Number(d0.unopened) || 0, winbackAt: msOf(d0.winback_at),
        },
      }
      const items = due.map((r) => {
        const dueAt = msOf(r.due_at)
        const staleMs = staleLimitFor(grace, dueAt)
        if (staleMs && t - dueAt > STALE_MS) stats.graced++
        return { kind: r.kind, dueAt, plannedAt: dueAt - jitter * 1000, localTime: r.local_time, row: r, ...(staleMs ? { staleMs } : {}) }
      })
      const { decisions, state } = decideGroup(base, items)
      const sent = []
      for (const dec of decisions) {
        const r = dec.due.row
        const time = TIME_RE.test(r.local_time || '') ? r.local_time : '07:30'
        const next = dec.action === 'defer' ? new Date(dec.until) : nextAt(r.kind, time, tz, dec.sleep ? t + SLEEP_MS : t, jitter)
        writes.set(`${sid}|${r.kind}`, { sid, kind: r.kind, next: next.toISOString(), sent: null })
        if (dec.action === 'defer') { stats.deferred++; stats.reasons.deferred = (stats.reasons.deferred || 0) + 1; continue }
        if (dec.action === 'skip') { skip(r, dec.reason, r.kind); continue }
        sent.push({ dec, r })
      }
      if (sent.length) {
        devices.set(sid, { sid, day: state.sentDay, count: state.sentCount, n: sent.length, winback: sent.some((s) => s.dec.kind === 'winback'),
          prev: d0.push_ms, prevWinback: d0.winback_at ? new Date(d0.winback_at).toISOString() : null })
        for (const { dec, r } of sent) {
          // Sign subscribers: that sign's line for the device's local date (null on any error: the generic text goes).
          // On the 1st (the 2nd for some cooling devices) that line is "your month ahead" (docs/YEARLY_2027.md "Push").
          const monthAhead = dec.kind === 'morning' && monthAheadDay(t, tz, tierOf(base.state, t) === TIERS.cooling)
          const signText = dec.kind === 'morning' && validSign(r.sign) ? signMorning(r.sign, r.locale, tz, t, signMemo, { monthAhead }) : null
          const payload = payloadFor(dec.kind, r.locale, { sky: base.skyEvent, merge: dec.merge, sign: r.sign, signText })
          // What to put back if this send never starts (budget spent): the row as it was claimed.
          const undo = [{ sid, kind: r.kind, next: new Date(r.due_at).toISOString(), sent: r.prev_sent ? new Date(r.prev_sent).toISOString() : null }]
          if (dec.merge === 'sky' && skyRow) {
            const skyDue = due.find((x) => x.kind === 'sky')
            undo.push({ sid, kind: 'sky', next: skyDue ? new Date(skyDue.due_at).toISOString() : null, sent: skyRow.last_sent_at ? new Date(skyRow.last_sent_at).toISOString() : null })
          }
          sends.push({ sid, row: r, kind: dec.kind, merge: dec.merge, payload, signed: Boolean(signText), options: { ...pushOptions(dec.kind, t, tz), timeout: timeoutMs }, undo })
        }
      }
    }

    // Device state first, with a compare-and-set: if another run sent to this device meanwhile, drop ours.
    let won = new Set()
    if (devices.size) {
      const dv = [...devices.values()]
      const res = await sql`
        UPDATE push_subscriptions s SET sent_day = u.day::date, sent_count = u.cnt, last_push_at = ${tIso},
          unopened = LEAST(1000, s.unopened + u.n), winback_at = CASE WHEN u.wb THEN ${tIso}::timestamptz ELSE s.winback_at END
        FROM unnest(${dv.map((d) => d.sid)}::uuid[], ${dv.map((d) => d.day)}::text[], ${dv.map((d) => d.count)}::int[],
                    ${dv.map((d) => d.n)}::int[], ${dv.map((d) => d.winback)}::boolean[], ${dv.map((d) => String(d.prev))}::bigint[]) AS u(id, day, cnt, n, wb, prev)
        WHERE s.id = u.id AND coalesce((extract(epoch FROM s.last_push_at) * 1000)::bigint, 0) = u.prev
        RETURNING s.id::text AS sid`
      won = new Set(res.map((x) => x.sid))
    }
    const go = []
    for (const s of sends) {
      if (!won.has(s.sid)) { skip(s.row, 'cap', s.row.kind); continue }
      go.push(s)
      writes.get(`${s.sid}|${s.row.kind}`).sent = tIso
      // The morning notification carried today's sky alert: mark the sky reminder as done for today.
      if (s.merge === 'sky') {
        const w = writes.get(`${s.sid}|sky`)
        if (w) w.sent = tIso
        else writes.set(`${s.sid}|sky`, { sid: s.sid, kind: 'sky', next: null, sent: tIso })
      }
    }
    if (writes.size) {
      const w = [...writes.values()]
      await sql`
        UPDATE push_reminders r SET next_at = coalesce(u.n, r.next_at), last_sent_at = coalesce(u.sent, r.last_sent_at)
        FROM unnest(${w.map((x) => x.sid)}::uuid[], ${w.map((x) => x.kind)}::text[], ${w.map((x) => x.next)}::timestamptz[], ${w.map((x) => x.sent)}::timestamptz[]) AS u(sid, kind, n, sent)
        WHERE r.subscription_id = u.sid AND r.kind = u.kind`
    }
    return go.length ? { tIso, devices, go, pending: go.length, failed: new Map(), gone: [] } : null
  }

  const miss = (b, s) => { // a send of batch `b` that reached nobody
    const f = b.failed.get(s.sid) || { n: 0, winback: false }
    f.n++
    if (s.kind === 'winback') f.winback = true
    b.failed.set(s.sid, f)
  }
  // Every send of batch `b` is done (or was put back): undo the caps of the ones that reached nobody, forget gone devices, write counters.
  async function finish(b) {
    // A notification nobody received doesn't use up the day's cap, the gap or the "not opened" count.
    if (b.failed.size) {
      const f = [...b.failed.entries()].map(([sid, x]) => ({ sid, ...x, all: x.n >= (b.devices.get(sid)?.n || 0), d: b.devices.get(sid) }))
      await sql`
        UPDATE push_subscriptions s SET sent_count = GREATEST(0, s.sent_count - u.n), unopened = GREATEST(0, s.unopened - u.n),
          last_push_at = CASE WHEN u.all_failed THEN (CASE WHEN u.prev = 0 THEN NULL ELSE to_timestamp(u.prev / 1000.0) END) ELSE s.last_push_at END,
          winback_at = CASE WHEN u.wb THEN u.pwb ELSE s.winback_at END
        FROM unnest(${f.map((x) => x.sid)}::uuid[], ${f.map((x) => x.n)}::int[], ${f.map((x) => x.all)}::boolean[],
                    ${f.map((x) => String(x.d.prev))}::bigint[], ${f.map((x) => x.winback)}::boolean[], ${f.map((x) => x.d.prevWinback)}::timestamptz[]) AS u(id, n, all_failed, prev, wb, pwb)
        WHERE s.id = u.id AND s.last_push_at = ${b.tIso}::timestamptz`
    }
    if (b.gone.length) await sql`DELETE FROM push_subscriptions WHERE endpoint = ANY(${b.gone}::text[])`
    await flush()
  }

  const finals = [] // write-backs of finished batches
  let fatal = null
  const done = (b) => { if (--b.pending === 0) finals.push(finish(b).catch((e) => { fatal ||= e })) }
  // Next batch: claim, decide and write it; hand out its sends ([] when it has none, null when nothing is due).
  let last = false
  const claimNext = async () => {
    if (last) return null
    const t = now ?? Date.now()
    const rows = await claim(sql, t, batch)
    stats.batches++
    stats.due += rows.length
    if (rows.length < batch) last = true
    if (!rows.length) return null
    const b = await prepare(t, rows)
    if (!b) { await flush(); return [] }
    return b.go.map((s) => ({ s, b }))
  }

  try {
    const { notStarted, error } = await stream(claimNext, concurrency, async ({ s, b }) => {
      const result = await send(s.row, s.kind, s.payload, s.options)
      if (result === 'sent') {
        stats.sent++; bump(counts, 'push_sent', s.row.locale, s.kind)
        // Also counted apart: push_open morning-sign / push_sent morning-sign is the open rate of sign subscribers' mornings.
        if (s.signed) { stats.sign++; bump(counts, 'push_sent', s.row.locale, 'morning-sign') }
      }
      else if (result === 'gone') { stats.gone++; b.gone.push(s.row.endpoint) }
      else { stats.failed++; miss(b, s) }
      done(b)
    }, deadline, Math.max(concurrency, batch >> 1)) // claim the next batch while half of this one is still waiting
    if (error) fatal ||= error
    // Out of time: put the reminders that never started back in the queue, as they were.
    if (notStarted.length) {
      stats.late += notStarted.length
      const back = notStarted.flatMap(({ s, b }) => { miss(b, s); return s.undo })
      try {
        await sql`
          UPDATE push_reminders r SET next_at = coalesce(u.n, r.next_at), last_sent_at = u.sent
          FROM unnest(${back.map((x) => x.sid)}::uuid[], ${back.map((x) => x.kind)}::text[], ${back.map((x) => x.next)}::timestamptz[], ${back.map((x) => x.sent)}::timestamptz[]) AS u(sid, kind, n, sent)
          WHERE r.subscription_id = u.sid AND r.kind = u.kind`
      } finally {
        for (const { b } of notStarted) done(b)
      }
    }
    await Promise.all(finals)
    if (fatal) throw fatal
  } finally {
    await flush()
  }
  return stats
}

export function authorizedCron(request) {
  const expected = process.env.CRON_SECRET
  const got = (request.headers.get('authorization') || '').replace(/^Bearer\s+/i, '')
  if (!expected || !got || got.length !== expected.length) return false
  return timingSafeEqual(Buffer.from(got), Buffer.from(expected))
}
