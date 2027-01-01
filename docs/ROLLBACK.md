# Rolling production back (and forward)

Production is the Vercel project on the **Hobby** plan, built from `main`, served at
`https://zodiac.anupammondal.in` and at the old host `https://zodiac-ruddy.vercel.app` (same
deployment; docs/MOVE.md). The Neon Function `pushtick` calls
`https://zodiac-ruddy.vercel.app/api/push/cron` every 5 minutes (docs/PUSH.md), so whatever deployment
holds the production domains also runs the reminder sender and, once a month, account retention
(docs/ACCOUNTS.md "Schedule").

## When to roll back

Roll back first, investigate after, when production is broken for users: pages or `/api/*` answer 5xx,
`/api/health?db=1` is not `200`, reminders stop (no `push cron` lines where there should be, or
`pushtick` logging non-200), or sign-in fails. A content or copy mistake is better fixed forward.

## Roll back (Instant Rollback)

**Dashboard:** Vercel → project → Deployments (or the production deployment's page) → **Instant
Rollback** → pick the deployment → confirm. No rebuild: the chosen deployment's existing build and
the configuration it was built with start serving the production domains within seconds.

**CLI** (same thing): `vercel rollback <deployment-url-or-id>`, then `vercel rollback status`.

What Vercel documents, and what it means here:

- **Hobby can only roll back to the previous production deployment.** Rolling back further is a Pro
  feature (`vercel rollback` answers "To rollback further than the previous production deployment,
  upgrade to pro."). To reach an older version on Hobby, revert the commits on `main` and let it
  deploy (that is a roll *forward* to old code, with today's env vars).
- **After a rollback, production domains are no longer assigned to new production deployments
  automatically.** A push to `main` still builds a production deployment, but it does **not** take
  over `zodiac.anupammondal.in` / `zodiac-ruddy.vercel.app`: production stays pinned to the
  rolled-back deployment until you undo the rollback by promoting a deployment (below). Don't be
  surprised that a fix merged to `main` "isn't live".
- The rolled-back deployment is the old build: it has the environment variables it was built with.
  A variable changed in Vercel since then is not in it (env changes only reach new deployments).

## Roll forward

Once a fixed deployment exists (a push to `main` built it, or a Preview you checked):

- **Dashboard:** the deployment's page → **Promote** (to Production). Or **Undo Rollback** on the
  rollback banner, which promotes the deployment that was live before.
- **CLI:** `vercel promote <deployment-url-or-id>`, then `vercel promote status`.

Promoting undoes the rollback state: auto-assignment of production domains to new `main` deployments
is restored. Then run the checks below, and **force one push tick** (see "Data").

## What to check after either step

1. **Version:** `curl -s https://zodiac.anupammondal.in/api/health` → `version` / `commit` (short SHA)
   and `built` are the deployment you meant. The About and Account screens show the same
   `<version>+<commit>`. (Deployments before `9f7ac65` probe the database on every `/api/health`; that
   is expected on such a rollback target.)
2. **Database:** `curl -s https://zodiac.anupammondal.in/api/health?db=1` → `200` with `"db":"ok"`
   A `503` always comes with `"db":"down"`: the app cannot reach Neon. `200` with `"db":"off"` means
   `DATABASE_URL` is missing from that build (`ok` is still `true`, so look at the `db` field, not only
   the status). Each instance reuses its probe for 30 s, so a check right after a fix can show the old
   state: wait half a minute and check again.
3. **Old host and the cron path:** `curl -s -o /dev/null -w '%{http_code}\n' https://zodiac-ruddy.vercel.app/api/health`
   → `200`. `/api/*` is never redirected on the old host (docs/MOVE.md), and it is what `pushtick`
   calls, so a non-200 here means no reminders.
4. **Cron ticks:** Neon console → project `zodiac` → Functions → `pushtick` → Logs. Every 5 minutes a
   line `pushtick <time>: 200 {...}`. On a gated deployment (from `c04e193`, i.e. `v2` today) most say
   `"asleep":true,"nextAt":…`; ticks that ran say `"ran":"due"|"max-age"|"forced"|…` and the Vercel
   log has a matching `push cron` line. On a pre-gate deployment (e.g. `c38c98f`) every tick runs the
   sender (`{"ok":true,"due":…}`, a `push cron` line each time). A `401` means `CRON_SECRET` differs
   between Vercel and the function; `503` means push is not configured in that build.
5. **Errors:** Vercel → project → Logs (production, level error) for the first 15 minutes, or
   `vercel logs requests --environment production --query 'httpStatus >= 500 AND httpStatus < 600' --since 15m`.

## Data

- **The schema is additive-only** (`neon/migrations/*.sql`: new tables, columns and indexes, never a
  drop or rename), so an older deployment runs on the newer schema: it simply ignores what it doesn't
  know. Never roll the **database** back to undo a code change; a Neon branch restore is only for data
  loss, and after one the push gate must be cleared (`?force=1`, docs/PUSH.md "Troubleshooting").
  If a future migration ever is not additive, note here which deployments it breaks before merging it.
- **The push sleep gate's state is shared between deployments.** It lives in the Vercel Data Cache
  under tag `push-next`, and the cron of whichever deployment holds the domains reads it. An entry's
  key is the key parts (`push-wake`, `root`/`link`, `v1`) plus the source text of the cached callback
  as built; `3bfd8a7` and the release with the monthly account retention build to the same text, but a build whose bundler renames
  that callback's variables gets other keys. That is safe: the deployment then reads the root from the
  database once and starts its own chain, and every write invalidates by the shared tag, so no
  deployment can keep a stale state.
  - *Rollback to a gated deployment* (anything from `c04e193`): the state stays compatible, whether
    both versions share the keys (same chain) or not (one extra root read). Nothing to do.
  - *Pre-gate code running again*, such as `c38c98f`. On Hobby, Instant Rollback reaches only the
    previous production deployment, so once a gated deployment has followed another gated one this
    happens only through a revert commit, which is a new deployment (a roll forward). That code never
    reads the Data Cache, so the gate state just sits there; every tick queries the database (as before the gate, so Neon is
    awake all the time: fine for a few days, it costs ~24 awake hours a day against the free plan's
    ~400 hours a month). But its write paths never call `scheduleChanged()`, so a device that turns
    on or moves a reminder during the rollback does **not** invalidate the gate.
  - *Roll forward from a pre-gate deployment:* the cached state may predate those writes, so a new
    or earlier reminder could wait up to the 3-hour safety net (it would still go out, late, not be
    dropped: docs/PUSH.md "Safety net"). **So after any roll forward, force one tick:**
    `curl -X POST -H "Authorization: Bearer $CRON_SECRET" "https://zodiac.anupammondal.in/api/push/cron?force=1"`
    (runs the sender now and drops the chain; the next tick reads a fresh root). If in doubt, do it
    after a rollback too; it is always safe.
- **Account retention markers** (Data Cache tag `account-retention`): deployments without the monthly
  job ignore them. If the month's marker is lost or the job runs twice in a month across a rollback,
  that is harmless (docs/ACCOUNTS.md "Schedule").
- **Rate limits:** a deployment from before the salt change hashes addresses with another salt, so
  the current minute's buckets start afresh after a switch. Harmless.
- **Service worker:** open apps keep their version until they update at a safe moment
  (docs/PUSH.md "Updates"). After a rollback the old worker is served again and installed apps
  switch back the same way; nothing to do.

## Error alerts

Twice a day the owner's assistant runs a scheduled check outside this repository (it needs the
owner's Vercel and Neon access, so it is not code here) and sends a notification to the owner's
phone when something is wrong. It only reads; it never rolls back, promotes or changes settings.

What it checks:

| Check | Healthy | Alert when |
|---|---|---|
| `GET https://zodiac.anupammondal.in/api/health?db=1` | `200`, `"ok":true,"db":"ok"` | any other status, `db` not `ok`, or no answer in 15 s |
| Neon Function `pushtick` logs since the last check | every line `pushtick …: 200 {…}` | any non-`200` status, `error …` (timeout, network), or no line for more than 15 minutes |
| Vercel runtime errors for production since the last check | none | any error, e.g. `push cron` stats with `failed`, `push wake invalidate failed`, `account retention failed`, a 5xx route |

Each alert names the check, the time and the first log line; it carries no user data.

How to respond:

1. Open the alert's link (the Vercel log or the Neon function log) and see whether it is still
   happening: run the three `curl`s in "What to check after".
2. **Health 503 / `db` down:** check Neon status and the project's compute (suspended is normal; it
   wakes on the probe). Free-plan quota used up → the compute stays off until the month resets or the
   plan changes; reminders and sign-in stop meanwhile. No rollback helps with that.
3. **`pushtick` non-200:** `401` → the `CRON_SECRET` in the function and in Vercel differ (rotate both,
   docs/PUSH.md "Operations"). `5xx` or timeouts since a deployment → roll back (above), then fix.
   A single timeout followed by `200`s → note it and watch the next check.
4. **Runtime errors since a deployment** → if users are affected, roll back; otherwise fix forward.
   `account retention failed` (or `timeout`) alone does not affect users: it is retried once on the
   next UTC day, so it shows up at most once a day until it works; look at the error text (the
   database, or migration 010) before the next day's try.
5. After any rollback or roll forward: the checks in "What to check after" and, after rolling forward,
   `?force=1`.

## Sources

Vercel documentation, as found through its documentation search on 1 January 2027:

- Instant Rollback (`https://vercel.com/docs/instant-rollback`): promoting a deployment undoes a
  rollback and restores auto-assignment of production domains (`vercel promote`).
- `vercel rollback` (`https://vercel.com/docs/cli/rollback`): on Hobby only the previous production
  deployment can be the target; `vercel rollback status`.
- Rolling back a production deployment (`https://vercel.com/docs/deployments/rollback-production-deployment`):
  the confirm / roll back / verify sequence and the `vercel logs requests … httpStatus >= 500` checks.
- Zero-downtime migration (`https://vercel.com/docs/migrate/zero-downtime`): a rollback returns traffic
  to a previous deployment without a DNS change; the target must have had a production domain.

Not from those pages but from this repo: which commits have the sleep gate, the cache keys and tags,
the cron path on the old host, and the health fields. That a rolled-back deployment keeps the
environment variables it was built with follows from deployments being immutable builds
(env changes apply on the next deployment, docs/PUSH.md); check the health `commit` after a rollback
rather than assume.
