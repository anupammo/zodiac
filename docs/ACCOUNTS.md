# Accounts: retention job

The privacy policy (Accounts) says: *"If an account is unused for 3 years, we will email you and then
delete it."* This page describes the monthly job that does it. Account basics (Google sign-in,
synced data, export, delete) are in `lib/account/server.js`, `lib/auth/*` and migration `006_accounts.sql`.

```
Neon scheduled trigger (monthly, UTC) ─▶ Neon Function "accounttick"
   ─▶ POST /api/account/retention (Bearer CRON_SECRET) ─▶ runRetention(): count, delete, send notices
```

| Piece | Where |
|---|---|
| Job, notice senders, settings | `lib/account/retention.js` |
| Endpoint | `app/api/account/retention/route.js` (same `CRON_SECRET` check as `/api/push/cron`) |
| Activity clock | `users.last_seen`: set on sign-in, and raised by any signed-in API request at most once a day (`touchUser` in `lib/auth/session.js` → `currentUser`) |
| Notice columns | `users.retention_warned_at`, `users.retention_warn_channel` (`'email'` or `'none'`), migration `010_account_retention.sql` |
| Scheduler tick | `neon/accounttick/index.mjs`, deployed as Neon Function `accounttick` |
| Tests | `tests/unit/retention.test.mjs` (`npm test`), `tests/db/retention.test.mjs` (needs a local Postgres, see the file) |

## Rules

- **Notice due:** `last_seen` is at least 3 years minus 30 days ago, and there is no notice since
  `last_seen` (a visit after a notice voids it). Once an email path exists, an earlier `'none'` notice is
  sent again by email (and its 30 days restart).
- **Delete due:** `last_seen` is at least 3 years ago **and** a notice since `last_seen` is at least
  30 days old **and** that notice was emailed (`channel = 'email'`). A `'none'` notice never leads
  to deletion unless `ACCOUNT_RETENTION_ALLOW_UNNOTIFIED=1` (only set this after changing the privacy
  wording, which promises an email).
- **What is deleted**, in one SQL statement (all or nothing; rows are locked and the conditions checked
  again, so an account used meanwhile is kept): the `users` row, its `user_data`, its
  `push_subscriptions` (and through `ON DELETE CASCADE` their `push_reminders`). These are all the
  tables that reference `users` (`USER_TABLES`; the database test fails if a new foreign key to
  `users` is added without updating it). Family vaults are not linked to accounts (encrypted,
  keyed by the invite link) and are not touched.
- Oldest `last_seen` first. Logs and the response hold **counts only**, never ids or addresses:
  `account retention {"mode","dryRun","channel","inactive","warnDue","deleteDue","deleteBlocked","deleted","deletedSubscriptions","deletedData","warned","warnFailed","maxDeletes","maxWarnings"}`.

## Safety

| Setting | Effect |
|---|---|
| `ACCOUNT_RETENTION_MODE` unset (default) | **Report-only**: one read query, counts in the log; no notice recorded, nothing deleted |
| `ACCOUNT_RETENTION_MODE=enforce` | Deletes and records notices (must be set explicitly) |
| `?dry=1` on the request | Report-only for that run, whatever the mode |
| `ACCOUNT_RETENTION_MAX_DELETES` (default 500) | Accounts deleted per run at most (hard limit 5000) |
| `ACCOUNT_RETENTION_MAX_WARNINGS` (default 200) | Notices per run at most (hard limit 5000); the rest go next month |
| `?max=N` | Lowers both caps for that run (cannot raise them) |
| `ACCOUNT_RETENTION_ALLOW_UNNOTIFIED=1` | Also delete after a `'none'` notice (see Rules) |

## Notice sender

No email path is built in, on purpose: user data stays with us, and the project uses no third-party
services, so the code has no email provider (an earlier draft had a Resend path; it was removed
before release). The notice is recorded with channel `'none'` and nothing is sent, so with the
default settings **no account is ever deleted**; the log shows how many accounts are waiting
(`deleteBlocked`).

To send real notices later, the owner decides on a mail path they run themselves (for example their
own mail server for `anupammondal.in`), records that decision in `docs/PRODUCT_PLAN.md` and on the
privacy page, and adds it in `pickSender()` (`lib/account/retention.js`) as
`{ channel: 'email', send(list) }`, where `send` gets `{ id, email, name }` for each due account and
returns the set of ids whose email was accepted. The words are `NOTICE` in the same file (English,
with one line in Hindi and Bengali): the account will be deleted in 30 days, with a link to
`${NEXTAUTH_URL}/account`; signing in once keeps it. The database test
(`tests/db/retention.test.mjs`, "email sender") covers the job's side of that interface with a
stand-in sender.

## Schedule it (monthly, like `pushtick`)

Not created yet. When migration `010_account_retention.sql` is applied and the code is deployed:

1. Neon project `zodiac` → Functions → create `accounttick` from `neon/accounttick/index.mjs`
   (the same code as `pushtick`, different log name).
   Env: `TARGET_URL=https://zodiac.anupammondal.in/api/account/retention` (append `?dry=1` for the
   first runs if you like), secret `CRON_SECRET` = the same value as in Vercel and `pushtick`.
   The old host `zodiac-ruddy.vercel.app` serves the same endpoint, but use the canonical one.
2. Neon → Triggers → new **scheduled** trigger `account-retention-monthly` → function `accounttick`,
   cron `23 3 2 * *` (03:23 UTC on the 2nd of each month).
3. Watch the first run (Vercel → Logs, filter `account retention`; Neon → Functions → `accounttick` → Logs).
   Before turning on enforce, check (read-only) that production has no other foreign key to `users`:
   `SELECT conrelid::regclass, conname FROM pg_constraint WHERE contype = 'f' AND confrelid = 'users'::regclass;`
   (expected: `push_subscriptions` and `user_data` only).
   It is report-only until `ACCOUNT_RETENTION_MODE=enforce` is set in Vercel (takes effect on the next deployment).
4. Run by hand: `curl -X POST -H "authorization: Bearer $CRON_SECRET" 'https://zodiac.anupammondal.in/api/account/retention?dry=1'`.

**Pause:** disable the trigger, or remove `ACCOUNT_RETENTION_MODE` (back to report-only).

Timing: a notice goes out in the first monthly run after an account reaches 3 years minus 30 days; it is
deleted in the first run at least 30 days later and at least 3 years after its last use (so 3 years
to about 3 years and 2 months after last use). The first accounts (Dec 2026) reach this in late 2029.
