// Server-only: invite-link counts and anonymous daily usage counters.
import { neon } from '@neondatabase/serverless'
import { createHash } from 'node:crypto'

export const CODE_RE = /^[A-Za-z0-9]{8}$/
const DEVICE_RE = /^[A-Za-z0-9]{22}$/
export const LOCALES = ['en', 'hi', 'bn']
// Every event the app may count. Anything else is ignored.
export const EVENTS = new Set([
  'active', 'active_app', 'source', 'install',
  'member_add', 'plan_start', 'push_on', 'push_off', 'quiet_on', 'pause',
  'family_create', 'family_join', 'card_open', 'card_share', 'card_download',
  'recap_open', 'ref_share', 'ref_join', 'wa_follow', 'wa_share',
  'panchang_open', 'kundli_make', 'invite_create', 'invite_open', 'invite_match', 'invite_reply', 'sky_on',
  'feedback_send', 'eclipse_open', 'guide_share',
  // Home hero: a sign revealed (sign-system), then its profile or today's horoscope opened (sign).
  'sign_reveal', 'sign_profile', 'sign_horoscope',
  // The New Year 2027 wish on home (components/NewYearWish.js): shown (once per device) / click / dismiss.
  'new_year',
  // Yearly pages (/horoscope/<year>, /rashifal/<year>): the hub's calculator revealed a sign
  // (slug-western|vedic), its card's full-forecast link (slug), a keep-it action
  // (save|install|signin|remind) and the link to the other system (slug-western|vedic).
  'yearly_reveal', 'yearly_open', 'yearly_cta', 'yearly_switch',
  // Sign kit: remembered sign set/clear, a shared day, a period tab opened, "Today" opened from home.
  'my_sign', 'kit_share', 'kit_tab', 'kit_today',
  'account_signin_start', 'account_signin', 'account_signout', 'account_delete',
  // Notifications: soft ask shown / yes / not-now, and the browser permission result.
  'push_soft_ask', 'push_perm',
  // Sign reminders (a remembered sign's morning notification): shown / yes / on / later / off / use / change / stop / keep, by surface.
  'sign_push',
  // Install banner shown (ios / prompt / inapp) and the browser install prompt's outcome.
  'pwa_banner', 'pwa_prompt',
  // The old app (installed from the old address) opened here: its "get the new app" card
  // (components/pwa/OldAppCard.js) shown (once per tab) / install / dismiss / bring (the move link).
  'old_app',
  // Reliability: the error's type and the first path segment, or a sync error code. Never message text.
  'client_error', 'sync_error',
])
const BUCKET_RE = /^[a-z0-9-]{0,24}$/

export const growthConfigured = () => Boolean(process.env.DATABASE_URL)
const db = () => neon(process.env.DATABASE_URL)
const hashDevice = (device) => createHash('sha256').update(`zodiacsign-ref:${device}`).digest('hex')

/** Returns 'joined' | 'already' | 'invalid'. A device only ever counts once, for its first referrer. */
export async function recordJoin(code, device) {
  if (!CODE_RE.test(code || '') || !DEVICE_RE.test(device || '')) return 'invalid'
  const rows = await db()`INSERT INTO referral_joins (device_hash, code) VALUES (${hashDevice(device)}, ${code}) ON CONFLICT (device_hash) DO NOTHING RETURNING 1`
  return rows.length ? 'joined' : 'already'
}

/** Days (UTC, YYYY-MM-DD) on which the first 50 friends joined through `code`. */
export async function joinDates(code) {
  if (!CODE_RE.test(code || '')) return null
  const rows = await db()`SELECT to_char(created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD') AS d FROM referral_joins WHERE code = ${code} ORDER BY created_at LIMIT 50`
  return rows.map((r) => r.d)
}

/** Validates and aggregates a batch of [event, bucket] pairs. */
export function parseEvents(body) {
  const locale = LOCALES.includes(body?.l) ? body.l : 'en'
  if (!Array.isArray(body?.e)) return null
  const counts = new Map()
  for (const item of body.e.slice(0, 20)) {
    if (!Array.isArray(item)) continue
    const [event, bucket = ''] = item
    if (!EVENTS.has(event) || typeof bucket !== 'string' || !BUCKET_RE.test(bucket)) continue
    const k = `${event}|${bucket}`
    counts.set(k, (counts.get(k) || 0) + 1)
  }
  return { locale, rows: [...counts].map(([k, n]) => { const [event, bucket] = k.split('|'); return { event, bucket, n: Math.min(n, 5) } }) }
}

export async function countEvents({ locale, rows }) {
  if (!rows.length) return 0
  await db()`
    INSERT INTO daily_counts (day, event, locale, bucket, n)
    SELECT (now() AT TIME ZONE 'UTC')::date, e, ${locale}, b, n
    FROM unnest(${rows.map((r) => r.event)}::text[], ${rows.map((r) => r.bucket)}::text[], ${rows.map((r) => r.n)}::int[]) AS x(e, b, n)
    ON CONFLICT (day, event, locale, bucket) DO UPDATE SET n = daily_counts.n + EXCLUDED.n`
  return rows.length
}

/** Totals for the last `days` days, for the owner's stats view. */
export async function stats(days = 30) {
  const d = Math.max(1, Math.min(365, Number(days) || 30))
  const sql = db()
  const [counts, referrals] = await Promise.all([
    sql`SELECT to_char(day, 'YYYY-MM-DD') AS day, event, locale, bucket, n FROM daily_counts WHERE day > (now() AT TIME ZONE 'UTC')::date - ${d}::int ORDER BY day DESC, event, locale, bucket`,
    sql`SELECT count(*)::int AS joins, count(DISTINCT code)::int AS referrers FROM referral_joins WHERE created_at > now() - make_interval(days => ${d}::int)`,
  ])
  return { days: d, counts, referrals: referrals[0] }
}
