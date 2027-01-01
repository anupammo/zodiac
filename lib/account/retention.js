// Account retention (privacy policy, "Accounts"): an account unused for 3 years is sent a notice,
// and deleted with all its server data once the notice is at least 30 days old.
// Run once a month by the push cron (lib/account/monthly.js), or by hand through
// POST /api/account/retention (docs/ACCOUNTS.md).
//
// Safety: without ACCOUNT_RETENTION_MODE=enforce the job only counts (no notices, no deletes);
// ?dry=1 does the same for one run; each run deletes at most `maxDeletes` accounts and records
// at most `maxWarnings` notices. By default an account is deleted only after a notice that was
// really emailed (channel 'email'), so the policy's "we will email you and then delete it" holds.
import { db } from './server'

export const DEFAULT_MAX_DELETES = 500
export const DEFAULT_MAX_WARNINGS = 200
export const HARD_MAX = 5000
/** A 'none' notice younger than this may be another run's claim in flight (an email sender skips it). */
export const CLAIM_WINDOW = '1 hour'

/**
 * Every table that holds rows for a user, and its column. Deleting an account removes these rows
 * in the same statement (push_reminders rows go with their push_subscriptions row, ON DELETE CASCADE).
 * The database test checks this list against the foreign keys that reference users.
 */
export const USER_TABLES = [
  { table: 'push_subscriptions', column: 'user_id' },
  { table: 'user_data', column: 'user_id' },
]

/** Accounts live in the database (not the local in-memory store): the job has something to do. */
export const retentionDbConfigured = (env = process.env) => Boolean(env.DATABASE_URL) && env.ACCOUNT_STORE !== 'memory'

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

/** The notice's words, for a sender (English, with one line in Hindi and Bengali). */
export const NOTICE = {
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
 * The sender the job uses. Only 'none' today: user data stays with us, so no third-party email
 * service is built in (docs/ACCOUNTS.md "Notice sender"). An email path the owner runs (their own
 * mail server for the domain) can be added here as { channel: 'email', send(list) → Set of ids
 * whose email was accepted }; until then no account is ever deleted (deleteBlocked counts them).
 */
export function pickSender() {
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
             OR (${email}::boolean AND retention_warn_channel = 'none' AND email IS NOT NULL
                 AND retention_warned_at <= now() - ${CLAIM_WINDOW}::interval)))::int AS warn_due,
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

  // 2. Notices, oldest first. Claimed before sending, in one statement on rows locked here
  //    (SKIP LOCKED): the claim records a 'none' notice, so two runs at once (a cache race, or a run
  //    that outlived the cron's wait) never pick the same account, and an email is sent only for a
  //    claimed row. Sent → upgraded to 'email'; refused → the claim is undone (the row as before);
  //    unreachable (no address) → stays 'none'. A run stopped between claim and send leaves a 'none'
  //    notice, which is not enough to delete (unless allowUnnotified) and, for an email sender, is
  //    due again once older than CLAIM_WINDOW.
  if (config.maxWarnings > 0 && c.warn_due > 0) {
    const claimed = await sql`
      WITH c AS (
        SELECT id, retention_warned_at::text AS old_at, retention_warn_channel AS old_channel FROM users
        WHERE last_seen <= now() - interval '3 years' + interval '30 days'
          AND (retention_warned_at IS NULL OR retention_warned_at < last_seen
               OR (${email}::boolean AND retention_warn_channel = 'none' AND email IS NOT NULL
                   AND retention_warned_at <= now() - ${CLAIM_WINDOW}::interval))
        ORDER BY last_seen LIMIT ${config.maxWarnings}
        FOR UPDATE SKIP LOCKED
      )
      UPDATE users u SET retention_warned_at = now(), retention_warn_channel = 'none'
      FROM c WHERE u.id = c.id
      RETURNING u.id, u.email, u.name, c.old_at, c.old_channel, u.retention_warned_at::text AS claimed_at`
    if (!email) {
      stats.warned = claimed.length
      return stats
    }
    const reachable = claimed.filter((u) => u.email)
    const at = claimed[0]?.claimed_at
    const undo = async (rows) => {
      if (!rows.length) return
      await sql`
        UPDATE users u SET retention_warned_at = r.old_at, retention_warn_channel = r.old_channel
        FROM unnest(${rows.map((x) => x.id)}::uuid[], ${rows.map((x) => x.old_at)}::timestamptz[], ${rows.map((x) => x.old_channel)}::text[])
          AS r(id, old_at, old_channel)
        WHERE u.id = r.id AND u.retention_warn_channel = 'none' AND u.retention_warned_at = ${at}::timestamptz`
    }
    let sent
    try {
      sent = reachable.length ? await sender.send(reachable.map(({ id, email: e, name }) => ({ id, email: e, name }))) : new Set()
    } catch (e) {
      await undo(reachable)
      throw e
    }
    const ok = reachable.filter((u) => sent.has(u.id))
    await undo(reachable.filter((u) => !sent.has(u.id)))
    stats.warnFailed = reachable.length - ok.length
    const upgraded = ok.length ? await sql`
      UPDATE users SET retention_warn_channel = 'email'
      WHERE id = ANY(${ok.map((u) => u.id)}::uuid[]) AND retention_warn_channel = 'none' AND retention_warned_at = ${at}::timestamptz
      RETURNING 1` : []
    stats.warned = upgraded.length + (claimed.length - reachable.length)
  }
  return stats
}
