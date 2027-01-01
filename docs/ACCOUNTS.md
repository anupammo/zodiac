# Accounts: retention job

The privacy policy (Accounts) says: *"If an account is unused for 3 years, we will email you and then
delete it."* This page describes the monthly job that does it. Account basics (Google sign-in,
synced data, export, delete) are in `lib/account/server.js`, `lib/auth/*` and migration `006_accounts.sql`.

```
Neon trigger (every 5 min) ─▶ pushtick ─▶ POST /api/push/cron (Bearer CRON_SECRET)
   ─▶ sleep gate ─▶ (a tick that queries the database anyway) sendDue()
   ─▶ monthlyRetention(): once a month, from the 2nd 03:20 UTC ─▶ runRetention(): count, delete, send notices
```

| Piece | Where |
|---|---|
| Job, notice senders, settings | `lib/account/retention.js` |
| Monthly start | `lib/account/monthly.js`, called by `app/api/push/cron/route.js` after the sender |
| Manual endpoint | `app/api/account/retention/route.js` (same `CRON_SECRET` check as `/api/push/cron`) |
| Activity clock | `users.last_seen`: set on sign-in, and raised by any signed-in API request at most once a day (`touchUser` in `lib/auth/session.js` → `currentUser`) |
| Notice columns | `users.retention_warned_at`, `users.retention_warn_channel` (`'email'` or `'none'`), migration `010_account_retention.sql` |
| Tests | `tests/unit/retention.test.mjs`, `tests/unit/retention-monthly.test.mjs` (`npm test`); `tests/db/retention.test.mjs`, `tests/db/wake.test.mjs` (6)–(7) (local Postgres, see the files); `tests/load/wake-http.mjs` step 9 (the real route in `next start`) |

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

## Schedule (the push cron starts it, once a month)

There is no scheduler of its own: no Neon function, no trigger, no second copy of `CRON_SECRET`. The
5-minute push cron (`/api/push/cron`, already called by the Neon function `pushtick` with
`CRON_SECRET`) gives the job its chance after the sender:

- **When:** at most once per UTC calendar month, on or after the **2nd at 03:20 UTC**
  (`retentionMonth()` in `lib/account/monthly.js`; the 1st and the 2nd before 03:20 belong to no run).
- **Only on a tick that queries the database anyway** (the sleep gate read its root, or the sender ran,
  or `?force=1`). An idle tick (`asleep` with nothing read) never looks at the job, so the job adds **no
  database wake** and idle ticks stay at zero queries. The gate's 3-hour safety net makes such a tick
  happen at least every 3 hours, so the run starts between 03:20 and about 06:25 UTC on the 2nd (sooner
  when a reminder is due).
- **After the sender, time-boxed:** it starts only if at least 5 s of the route's 60 s are left and waits
  at most 20 s (the sender's budget is 45 s). A failure or timeout is caught and logged
  (`account retention failed|timeout (retried tomorrow)`), never fails the tick, and the reminders of
  that tick are already out. A timeout stops the wait, not the job: it goes on until it ends or the
  function is stopped at the route's `maxDuration`; the day claim keeps a second start off until the
  next UTC day.
- **Mode:** `ACCOUNT_RETENTION_MODE` as always: report-only unless it is `enforce` (it is not set).
  Caps from the environment, per run; `?dry` / `?max` exist only on the manual endpoint. A failed or
  timed-out run is retried once a day, so a bad month can add one capped run a day.
- **Needs push configured:** the route answers 503 `push not configured` before the gate when the VAPID
  keys are missing, and then the job never starts either. Without push keys, run it by hand
  (`/api/account/retention`) or restore the keys.
- **"Already ran" markers** (Next.js Data Cache, tag `account-retention`, never the database):
  `month(YYYY-MM)` when the month's run finished, and `day(YYYY-MM-DD)`, the claim of the day's attempt,
  so a failed or timed-out run is retried the next UTC day rather than on every tick that queries. With
  the month marker present a tick does one cache read and no query; with today's claim present, two
  cache reads and no query. Each marker is read on its own, never from inside another cached callback:
  Next.js skips the read of an `unstable_cache` called inside another one's callback, so a nested claim
  would never be seen (`tests/load/wake-http.mjs` step 10 checks this on a real `next start`).
- **If a marker is lost** (cache eviction or purge, a deployment whose cache key differs, a Preview
  cache), the job runs again later that month. That is harmless by design of `runRetention()`: report
  mode writes nothing; enforce records a notice only when there is none since the account's last visit
  (so no second notice; a run in the same day or month finds it recorded), and deletes only accounts
  whose recorded notice is at least 30 days old. Deletes re-check the conditions on locked rows.
- **Two runs at once** (two cron calls that both miss the day claim at the same moment: the cache has no
  compare-and-set; or the manual endpoint during a cron run): notices are claimed in one statement on
  locked rows (`FOR UPDATE SKIP LOCKED`) before anything is sent, so the runs never pick the same
  account and no one is mailed twice (`tests/db/retention.test.mjs`). A claim is a `'none'` notice; the
  email sender upgrades it to `'email'` once sent, undoes it if the send is refused, and a run stopped in
  between leaves a `'none'` notice that an email sender picks up again after an hour (and that never
  allows a delete unless `ACCOUNT_RETENTION_ALLOW_UNNOTIFIED=1`).
- **Migration 010 not applied yet:** the run fails with "column does not exist"; that is recorded as the
  month's run with a warning (`account retention skipped: … not migrated`), not an error on every tick.
  Apply `neon/migrations/010_account_retention.sql` and the next month runs (or run it by hand).

**Logs:** Vercel → Logs, filter `account retention`: `{"by":"cron","month":"2027-02","mode":"report",…counts}`.
The cron's JSON answer (and so the Neon `pushtick` log) carries `"retention":"ran"|"done"|"claimed"|"failed"|"timeout"|"no-time"|"no-schema"`
on ticks that queried the database in the run window.

Before turning on enforce, check (read-only) that production has no other foreign key to `users`:
`SELECT conrelid::regclass, conname FROM pg_constraint WHERE contype = 'f' AND confrelid = 'users'::regclass;`
(expected: `push_subscriptions` and `user_data` only). Enforce takes `ACCOUNT_RETENTION_MODE=enforce` in
Vercel (effective on the next deployment); do not set it before there is an email path (see above).

**Run by hand:** `curl -X POST -H "authorization: Bearer $CRON_SECRET" 'https://zodiac.anupammondal.in/api/account/retention?dry=1'`
(a manual run does not touch the monthly markers; the monthly run still happens, harmlessly).
**Run the monthly start again this month:** `vercel cache invalidate --tag account-retention` (drops the
markers; the next tick that queries runs it).

**Pause:** remove `ACCOUNT_RETENTION_MODE` (back to report-only). Pausing the Neon trigger
`push-reminders-every-5-min` pauses this job too.

**Why no `accounttick` function any more:** an earlier plan had a Neon function `accounttick` and a monthly
trigger, which needed `CRON_SECRET` copied into one more place. These docs said it was not created yet.
With the cron starting the job nothing referenced `neon/accounttick/`, so it was removed (it is in git
history). If such a function and trigger were created after all, disable the trigger; left running, the
job would just run twice a month, which is harmless (see above).

Timing: a notice goes out in the first monthly run after an account reaches 3 years minus 30 days; it is
deleted in the first run at least 30 days later and at least 3 years after its last use (so 3 years
to about 3 years and 2 months after last use). The first accounts (Dec 2026) reach this in late 2029.
