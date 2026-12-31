// Account retention (privacy policy, "Accounts"): an account unused for 3 years is sent a notice,
// and deleted with all its server data once the notice is at least 30 days old.
// Run monthly by a Neon scheduled trigger → POST /api/account/retention (docs/ACCOUNTS.md).
//
// Safety: without ACCOUNT_RETENTION_MODE=enforce the job only counts (no notices, no deletes);
// ?dry=1 does the same for one run; each run deletes at most `maxDeletes` accounts and records
// at most `maxWarnings` notices. By default an account is deleted only after a notice that was
// really emailed (channel 'email'), so the policy's "we will email you and then delete it" holds.
import { db } from './server'

export const DEFAULT_MAX_DELETES = 500
export const DEFAULT_MAX_WARNINGS = 200
export const HARD_MAX = 5000
const RESEND_BATCH = 100 // Resend's batch endpoint takes at most 100 emails a call

/**
 * Every table that holds rows for a user, and its column. Deleting an account removes these rows
 * in the same statement (push_reminders rows go with their push_subscriptions row, ON DELETE CASCADE).
 * The database test checks this list against the foreign keys that reference users.
 */
export const USER_TABLES = [
  { table: 'push_subscriptions', column: 'user_id' },
  { table: 'user_data', column: 'user_id' },
]

const intOr = (v, d) => { const n = Number.parseInt(v, 10); return Number.isFinite(n) && n >= 0 ? n : d }

/** Job settings from the environment and the request's query string. Pure. */
export function retentionConfig(env = process.env, query = {}) {
  const dryRun = ['1', 'true', 'yes'].includes(String(query.dry ?? query.dryRun ?? '').toLowerCase())
  const mode = String(env.ACCOUNT_RETENTION_MODE || '').trim().toLowerCase() === 'enforce' ? 'enforce' : 'report'
  const cap = (envValue, def) => Math.min(intOr(envValue, def), HARD_MAX)
  let maxDeletes = cap(env.ACCOUNT_RETENTION_MAX_DELETES, DEFAULT_MAX_DELETES)
  let maxWarnings = cap(env.ACCOUNT_RETENTION_MAX_WARNINGS, DEFAULT_MAX_WARNINGS)
  // ?max=N can only lower the caps for this run.
  if (query.max !== undefined && query.max !== null && query.max !== '') {
    const m = intOr(query.max, 0)
    maxDeletes = Math.min(maxDeletes, m)
    maxWarnings = Math.min(maxWarnings, m)
  }
  return {
    mode,
    dryRun,
    writes: mode === 'enforce' && !dryRun,
    maxDeletes,
    maxWarnings,
    // Delete after a notice that could not be emailed (channel 'none'). Off by default; turning it
    // on needs the privacy wording changed first (it promises an email).
    allowUnnotified: env.ACCOUNT_RETENTION_ALLOW_UNNOTIFIED === '1',
  }
}

// ── Notice senders ──────────────────────────────────────────────────────────

const NOTICE = {
  subject: 'Your ZodiacSign account will be deleted in 30 days',
  text: (name, url) => [
    `Hello${name ? ` ${name}` : ''},`,
    '',
    'You have not used your ZodiacSign account for almost 3 years. As our privacy policy says, we will delete it, with the profiles and logs backed up to it, in 30 days.',
    `To keep it, just sign in once: ${url}`,
    'To let it go, you need to do nothing.',
    '',
    'हिंदी: लगभग 3 साल से आपका ZodiacSign खाता इस्तेमाल नहीं हुआ है। 30 दिन में हम इसे हटा देंगे। रखना हो तो एक बार साइन इन करें: ' + url,
    'বাংলা: প্রায় ৩ বছর আপনার ZodiacSign অ্যাকাউন্ট ব্যবহার হয়নি। ৩০ দিনে আমরা এটি মুছে দেব। রাখতে চাইলে একবার সাইন ইন করুন: ' + url,
  ].join('\n'),
}

export const accountUrl = (env = process.env) =>
  `${String(env.NEXTAUTH_URL || env.NEXT_PUBLIC_SITE_URL || 'https://zodiac.anupammondal.in').trim().replace(/\/+$/, '')}/account`

/** No provider configured: the notice is recorded with channel 'none' and nothing is sent. */
export const noneSender = { channel: 'none', async send(list) { return new Set(list.map((u) => u.id)) } }

/**
 * Resend (https://resend.com) over plain HTTPS, used only when RESEND_API_KEY and ACCOUNT_EMAIL_FROM
 * are both set. Returns the ids whose email the provider accepted.
 */
export function resendSender({ apiKey, from, replyTo, url, fetchImpl = fetch }) {
  return {
    channel: 'email',
    async send(list) {
      const sent = new Set()
      for (let i = 0; i < list.length; i += RESEND_BATCH) {
        const chunk = list.slice(i, i + RESEND_BATCH)
        const body = chunk.map((u) => ({ from, to: [u.email], subject: NOTICE.subject, text: NOTICE.text(u.name, url), ...(replyTo ? { reply_to: replyTo } : {}) }))
        try {
          const res = await fetchImpl('https://api.resend.com/emails/batch', {
            method: 'POST',
            headers: { authorization: `Bearer ${apiKey}`, 'content-type': 'application/json' },
            body: JSON.stringify(body),
            signal: AbortSignal.timeout(15_000),
          })
          if (res.ok) for (const u of chunk) sent.add(u.id)
          else console.log('account retention: email batch refused', res.status)
        } catch (e) {
          console.log('account retention: email batch failed', e?.name || 'error')
        }
      }
      return sent
    },
  }
}

export function pickSender(env = process.env, fetchImpl) {
  if (env.RESEND_API_KEY && env.ACCOUNT_EMAIL_FROM) {
    return resendSender({ apiKey: env.RESEND_API_KEY, from: env.ACCOUNT_EMAIL_FROM, replyTo: env.ACCOUNT_EMAIL_REPLY_TO || '', url: accountUrl(env), fetchImpl })
  }
  return noneSender
}

// ── The job ─────────────────────────────────────────────────────────────────
// Clock: users.last_seen (sign-in, or any signed-in API request, at most one write a day).
// A notice counts only while retention_warned_at >= last_seen; coming back voids it.

/**
 * One run. Returns counts only (never ids or addresses).
 * report: { warnDue, deleteDue, deleteBlocked, inactive } and nothing is written.
 * enforce: also deletes (≤ maxDeletes) and records notices (≤ maxWarnings).
 */
export async function runRetention({ config = retentionConfig(), sender = pickSender(), sql = db() } = {}) {
  const email = sender.channel === 'email'
  const allow = config.allowUnnotified
  const [c] = await sql`
    SELECT
      count(*) FILTER (WHERE last_seen <= now() - interval '3 years' + interval '30 days')::int AS inactive,
      count(*) FILTER (WHERE last_seen <= now() - interval '3 years' + interval '30 days'
        AND (retention_warned_at IS NULL OR retention_warned_at < last_seen
             OR (${email}::boolean AND retention_warn_channel = 'none' AND email IS NOT NULL)))::int AS warn_due,
      count(*) FILTER (WHERE last_seen <= now() - interval '3 years'
        AND retention_warned_at >= last_seen AND retention_warned_at <= now() - interval '30 days'
        AND (retention_warn_channel = 'email' OR ${allow}::boolean))::int AS delete_due,
      count(*) FILTER (WHERE last_seen <= now() - interval '3 years'
        AND retention_warned_at >= last_seen AND retention_warned_at <= now() - interval '30 days'
        AND retention_warn_channel = 'none' AND NOT ${allow}::boolean)::int AS delete_blocked
    FROM users`
  const stats = {
    mode: config.mode, dryRun: config.dryRun, channel: sender.channel,
    inactive: c.inactive, warnDue: c.warn_due, deleteDue: c.delete_due, deleteBlocked: c.delete_blocked,
    deleted: 0, deletedSubscriptions: 0, deletedData: 0, warned: 0, warnFailed: 0,
    maxDeletes: config.maxDeletes, maxWarnings: config.maxWarnings,
  }
  if (!config.writes) return stats

  // 1. Delete. One statement, so the account and every row linked to it go together or not at all;
  //    the conditions are checked again on rows locked here, so an account used meanwhile is kept.
  if (config.maxDeletes > 0 && c.delete_due > 0) {
    const [d] = await sql`
      WITH c AS (
        SELECT id FROM users
        WHERE last_seen <= now() - interval '3 years'
          AND retention_warned_at >= last_seen AND retention_warned_at <= now() - interval '30 days'
          AND (retention_warn_channel = 'email' OR ${allow}::boolean)
        ORDER BY last_seen LIMIT ${config.maxDeletes}
        FOR UPDATE SKIP LOCKED
      ),
      s AS (DELETE FROM push_subscriptions WHERE user_id IN (SELECT id FROM c) RETURNING 1),
      d AS (DELETE FROM user_data WHERE user_id IN (SELECT id FROM c) RETURNING 1),
      u AS (DELETE FROM users WHERE id IN (SELECT id FROM c) RETURNING 1)
      SELECT (SELECT count(*) FROM u)::int AS users, (SELECT count(*) FROM s)::int AS subs, (SELECT count(*) FROM d)::int AS data`
    stats.deleted = d.users; stats.deletedSubscriptions = d.subs; stats.deletedData = d.data
  }

  // 2. Notices, oldest first.
  if (config.maxWarnings > 0 && c.warn_due > 0) {
    const due = await sql`
      SELECT id, email, name FROM users
      WHERE last_seen <= now() - interval '3 years' + interval '30 days'
        AND (retention_warned_at IS NULL OR retention_warned_at < last_seen
             OR (${email}::boolean AND retention_warn_channel = 'none' AND email IS NOT NULL))
      ORDER BY last_seen LIMIT ${config.maxWarnings}`
    const reachable = email ? due.filter((u) => u.email) : due
    const unreachable = email ? due.filter((u) => !u.email).map((u) => u.id) : []
    const sent = reachable.length ? await sender.send(reachable) : new Set()
    const sentIds = reachable.filter((u) => sent.has(u.id)).map((u) => u.id)
    stats.warnFailed = reachable.length - sentIds.length
    // Recorded only if the account is still unused (re-checked here).
    const record = async (ids, channel) => {
      if (!ids.length) return 0
      const rows = await sql`
        UPDATE users SET retention_warned_at = now(), retention_warn_channel = ${channel}
        WHERE id = ANY(${ids}::uuid[]) AND last_seen <= now() - interval '3 years' + interval '30 days'
        RETURNING 1`
      return rows.length
    }
    stats.warned = (await record(sentIds, sender.channel)) + (await record(unreachable, 'none'))
  }
  return stats
}
