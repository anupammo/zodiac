# Push notifications: how it works

Reminders (morning horoscope, sky and festival alerts, Monday week ahead, Sunday recap,
evening mantra and check-in) are delivered as Web Push notifications at the times each
person chose, in their own timezone, even when the app is closed. People can set quiet
hours (default 22:00–07:00) and pause everything until tomorrow morning.

The product rules (few messages, caps, fatigue tiers, measuring) are in
[`PUSH_STRATEGY.md`](PUSH_STRATEGY.md); this page is how they are built.

```
Browser (Today page)                 Vercel (Next.js)                         Neon (Singapore)
 ─ Turn on notifications ─▶ POST /api/push/subscribe ─▶ push_subscriptions + push_reminders
 ─ Turn off ─────────────▶ DELETE /api/push/subscribe ─▶ rows deleted (cascade)
 ─ Send a test ──────────▶ POST /api/push/test ─────▶ web-push ─▶ browser push service ─▶ device
 ─ Pause / resume ───────▶ POST /api/push/pause ────▶ push_subscriptions.paused_until
Sign pages, horoscope, home ("Morning reminder for {sign}")
 ─ Turn on ──────────────▶ POST /api/push/subscribe (+ sign) ─▶ push_subscriptions.sign + reminders
 ─ Another sign / none ──▶ POST /api/push/sign ─────▶ push_subscriptions.sign
 ─ App open (≤ 1/hour) ──▶ POST /api/push/seen ─────▶ last_open_at = now, unopened = 0
Service worker
 ─ Notification tapped ──▶ POST /api/push/opened ───▶ unopened = 0 + daily_counts push_open/<kind>
 ─ Notification closed ──▶ POST /api/push/closed ───▶ daily_counts push_close/<kind>

Neon scheduled trigger (every 5 min, UTC) ─▶ Neon Function "pushtick"
   ─▶ POST /api/push/cron (Bearer CRON_SECRET) ─▶ sleep gate (Data Cache, no database) ─▶ nothing due: {asleep: true}
                                                                                     └▶ due: sendDue(): claim due rows in bulk, decide, write back, send
```

## Pieces

| Piece | Where |
|---|---|
| Scheduling maths (local time + IANA zone → UTC, DST-safe) | `lib/push/schedule.js` |
| Send-or-skip rules: caps, tiers, merge, TTL/urgency/topic, jitter (pure) | `lib/push/policy.js` |
| Storage, validation, sending, counters, cron auth | `lib/push/server.js` |
| Sleep gate: next wake in the Data Cache, invalidation, late window for held-back reminders | `lib/push/wake.js` |
| Sky and festival days (stations, eclipses, Ekadashi, Purnima, Amavasya, Sankranti) | `lib/astro` → `alertsOn`, `festivalsOn` |
| API routes | `app/api/push/{subscribe,sign,test,pause,cron,seen,opened,closed}/route.js` |
| Sign reminders: morning text for a sign (server only), shared line template, device record | `lib/push/signText.js`, `lib/push/signLine.js`, `lib/push/signRecord.js` |
| Service worker `push` / `notificationclick` handlers | `worker/index.js` (bundled into `/sw.js` by next-pwa) |
| UI (Reminders card on Today) | `components/wellness/TodayView.js` → `Reminders` |
| UI (sign reminder soft ask on sign pages, horoscope "Your day", home card) | `components/kit/SignReminder.js` → `SignReminderPanel.js` (lazy) |
| Scheduler tick | `neon/pushtick/index.mjs`, deployed as Neon Function `pushtick` |
| Database | Neon project `zodiac` (`crimson-butterfly-02683024`), branch `main` |

## Data stored (and nothing else)

`push_subscriptions`: endpoint, p256dh, auth, locale, timezone, quiet hours (start/end), paused-until, timestamps,
and (migration `007_push_strategy.sql`) the delivery counters: `last_open_at`, `unopened` (notifications in a row
not tapped), `sent_day` + `sent_count` (sent on the device's local date), `last_push_at`, `winback_at`, and
`jitter_s` (stable 0–240 s offset, filled from a hash of the endpoint by an insert trigger), and
(migration `009_sign_push.sql`) `sign`: the sun-sign slug (one of 12, e.g. `leo`, CHECK-constrained) when the
person turned on the morning reminder for a remembered sign; NULL otherwise. Linked to nothing else; deleted with the row.
`push_reminders`: subscription id, kind, local time (HH:MM), next send time (UTC, including the jitter),
`last_sent_at` (only when really sent, or when the morning notification carried the sky alert).
`daily_counts` (no ids): `push_sent`, `push_open`, `push_close` by kind, `push_skip` by `<reason>-<kind>`
(reasons `cap`, `seen`, `tier`, `quiet`, `stale`, `merged`); `push_sent`/`push_open`/`push_close` also count
`morning-sign` for mornings sent to a sign subscriber (opens/dismissals from the new worker; `morning-sign-profile`
for those where the device's profile line was shown instead); `push_soft_ask`, `push_perm` and `sign_push` come from the app.
Schema changes live in `neon/migrations/` (additive; safe to re-run).
No names, birth dates, profiles or health data. Turning notifications off deletes
the rows; a 404/410 from the push service deletes them automatically.

## Sign reminders (no birth date, no login)

For visitors who only chose "Remember my sign" (`zs.mySign`, always a Western sign: a Sidereal answer on the
home finder saves the Western sign of that birth date, lib/mySign.js). The button "Morning reminder for {sign}"
(server-rendered on `/signs/[slug]` "Today for {sign}", on the horoscope page's "Your day" header and in the home
"Today for {sign}" card) only opens an inline panel; only *Turn on* asks the browser. Never on load.

- **Turning on** saves the morning reminder (05:00–11:00, default 07:30) and the 08:15 sky alert with `sign`
  (`POST /api/push/subscribe`, optional field: absent = keep the stored sign, `null` = clear, else one of the
  12 slugs or 400). Nothing else is switched on, also on a device with a Today profile (Today's saved list is
  sent with every other kind off, and the earlier list and quiet hours are kept in `zs.push.sign.prev`).
  Quiet hours are clamped so the chosen time is never inside them. The sign is also remembered.
- **Changing the sign** (Remember another sign) calls `POST /api/push/sign {endpoint, sign}` (200, 400, 403, 404
  unknown endpoint, 503). It touches neither the reminders nor the counters. *Forget* / *Not my sign* ask first:
  *Forget and stop reminder* or *Keep my sign*.
- **Turning off** (*Turn off*, or *Forget and stop reminder*) depends on who owns the subscription:
  `by: 'sign'` (made by the sign panel, and Today has not saved reminders since) → it is deleted (DELETE +
  `unsubscribe()`), so whatever the panel switched on stops; on a profile device Today's saved list and quiet
  hours go back to `prev`. `by: 'today'` (Today made it, or saved its reminders since: `claimForToday()` in
  Today's Reminders card and soft ask) → only `sign` is cleared and Today's reminders stay.
- **On the device**: `zs.push.sign` = `{ slug, time, by: 'sign'|'today', prev? }` (labels the button; self-heals when
  the browser has no subscription any more). Today's "Turn off" clears it.
- **One subscription per browser** (`endpoint` is unique): sign and profile reminders share the row; there are
  never duplicates. Today's saves send no `sign`, so they keep it.
- **Morning text** (`lib/push/signText.js`, server only): the kit composer (`composeDay`) for the **device's local
  date**: "{sign} today: lucky colour {color}, number {number}. Do: {do}" (en/hi/bn, `reminders.sign`), the first
  "do" that keeps the body ≤ 110 characters, else a short form without one. Any error → the generic text.
  Link: `/<locale>/horoscope?sign=<slug>&day=<YYYY-MM-DD>&source=push-morning`; the horoscope page honours `day`
  within ±1 day of the site day, so the page shows the notification's values even where the device's date
  differs from India's. Win-back for a sign row links to `/horoscope?sign=<slug>&period=monthly&source=push-winback`;
  the new worker sends a device with a Today profile (a status snapshot of any age) to `profile_url` (Today's guide) instead.
- **Precedence of the morning body**: (1) a current on-device profile line (worker `pickBody`, as before; the tap
  then opens `profile_url` = `/today`), (2) the sign line, (3) the generic text. On a sky day the sky line is the
  title and the body stays as above. Caps, tiers, TTL, topic, urgency, jitter and deferral are unchanged.
- **Compatibility**: rows without a sign get byte-identical payloads. Older service workers ignore `sign` and
  `profile_url`: they show the sign body when there is no snapshot, and always open the sign link (also when they
  showed the profile line, and for the win-back), and send no `v`, so their opens and dismissals are not in the
  `morning-sign` buckets until the new worker takes over (on the next visit). The new worker (`pickUrl` in
  `worker/payload.js`) sends `v: 'sign'` or `v: 'profile'` with opens and dismissals of a sign subscriber's morning,
  so `push_open morning-sign / push_sent morning-sign` is their open rate.

## Delivery rules

Order of checks for each due reminder (`decide()` in `lib/push/policy.js`):

1. Retired health kinds are never sent. `sky` with nothing on today stays silent (not counted).
   `sky` is skipped as `merged` if the morning notification already carried it today.
2. More than 30 minutes late (e.g. after an outage): `stale`.
3. Paused, or inside the person's quiet hours (windows may cross midnight): `quiet`. Quiet hours and
   the evening slot are checked at the chosen time (`next_at` minus the device's jitter).
4. Fatigue tier (from `last_open_at` and `unopened`):
   active → everything; cooling (`unopened` ≥ 5 or no open for 7 days) → `morning` on even local
   day numbers only, `sky`, `week`; dormant (21 days) → `sky`, `week`, at most one a week;
   win-back (28 days, once per absence) → the due reminder becomes the single "Your month ahead"
   message (still subject to the caps below); asleep (45 days) → nothing, and its reminders are
   parked a week ahead (an open brings them back). Opening the app or tapping a notification resets it.
   A device not opened for 180 days is deleted at the start of each sender run (at least every 3 hours). A new subscription starts
   as "opened yesterday", so turning reminders on doesn't skip that day's first morning.
5. Already came: `morning` if the app was opened since 04:00 local today; `mantra` / `log` if opened
   in the last 3 hours: `seen`.
6. Caps: 2 a local day; 1 between 18:00 and quiet hours; 90 minutes between notifications.
   A daytime reminder blocked only by the 90-minute gap waits for it (same day, before 18:00, at most
   3 hours after its chosen time; counted as `deferred` in the cron log); otherwise `cap`.
7. On a sky or festival day the morning notification leads with the sky line (`merged: 'sky'`),
   and the sky reminder is then marked as done for the day. A sky alert due before a morning reminder
   that is still to come today (within 3 hours, not already skipped as `seen` or by tier) waits for it
   (`deferred`), so the two always arrive together.

Reminders due in the same tick for one device are decided together (`decideGroup()`), in priority
order `sky` > `morning` > `week` > `recap` > `mantra` > `log` (a due morning goes first when sky is
also due, so both arrive as one notification).

Throughput and safety (`sendDue()` in `lib/push/server.js`):

- **Claim** up to 1000 due rows in one statement (`UPDATE … FROM (SELECT … ORDER BY next_at LIMIT 1000
  FOR UPDATE SKIP LOCKED)`), moving `next_at` 10 minutes ahead as a lease and returning each row with
  its device. Overlapping runs never take the same row.
- Decide in JS, then write back in two `unnest` statements: device counters first, with a
  compare-and-set on `last_push_at` (if another run reached the device meanwhile, ours is dropped as
  `cap`), then every row's real `next_at` (= next local time + `jitter_s`) and `last_sent_at`.
  Writing back before sending means a crash can miss a reminder but never repeats one.
- Send with a pool of 128 concurrent requests, each with a 10 s timeout; 404/410 deletes the subscription
  (one statement per batch). A send that fails (5xx, network, timeout) is rolled back on the device
  (sent today, unopened, last push), so it doesn't use up the caps.
- Sends stream (`stream()`): the next batch is claimed and decided while half of the current one is
  still waiting, so a push service that hangs until the timeout holds one slot, not the whole batch.
- Loop until nothing is due or ~45 s have passed; no send starts after that, and reminders that never
  started are put back as they were claimed. Counters go to `daily_counts` in one upsert per batch.
- Capacity (measured locally, `tests/load/README.md`): one tick sends about 38 000 notifications
  (~850 a second with 20–200 ms push latency); the 07:30 rush of 100 000 subscribers goes out in one tick.
- Messages are localised (en / hi / bn) from `messages/*.json` → `reminders.*` and `astro.push.*`.

Sky and festival days (`alertsOn(now, tz)` in `lib/astro`): retrograde stations and eclipses on the
local day first, then Ekadashi (Shukla and Krishna), Purnima and Amavasya by the tithi at sunrise at the
city the Panchang page defaults to for the device's zone (`cityForTz`, e.g. Delhi for Asia/Kolkata;
06:00 local when the zone has none), so the push and the page it opens agree (a tithi spanning two
sunrises counts once; one that starts and ends between them counts on that day), and Sankranti when the Sun enters a sidereal sign (that day if before 18:00
local, else the next day; Makar Sankranti gets its own text).

Payload (declarative Web Push, Safari 18.4+, with the old flat fields kept for older service workers):

```json
{ "web_push": 8030, "mutable": true,
  "notification": { "title": "…", "body": "…", "navigate": "https://…/hi/today?source=push-morning", "lang": "hi", "tag": "zodiacsign-morning", "silent": false },
  "app_badge": 1, "kind": "morning", "merged": "sky", "title": "…", "body": "…", "url": "/hi/today?source=push-morning", "tag": "zodiacsign-morning", "lang": "hi" }
```

`app_badge` only for `morning` and `sky`; `merged` only when the morning carries the sky line.
Push options per kind: TTL `morning` until 11:00 local (30 min – 4 h), `sky`/`week`/`recap` 6 h,
`mantra`/`log`/test 1 h, win-back 24 h; urgency `low` for `week`/`recap`/win-back, else `normal`;
`Topic: zs-<kind>` so an offline phone receives only the newest of each kind.

## On the device (client)

- **Defaults** (`lib/wellness/ics.js`): new people start with morning 07:30, week
  ahead (Mon 08:00) and sky alerts on; mantra, evening check-in and Sunday recap are
  opt-in. `withDefaults()` keeps every saved choice exactly; only kinds never saved
  take the defaults.
- **Soft ask** (`components/wellness/PushAsk.js`): an inline card below the Today
  checklist, shown only after a value moment (first profile saved, first ritual ticked,
  Today opened on a second day, or rituals logged on an earlier day), never on the
  first load. It previews the real morning line for the device owner, has a time
  picker, and only *Turn on* calls `Notification.requestPermission()`. *Not now* hides
  it for 14 days, the second time for good; a block or a subscription ends it. Only
  browsers whose permission is still `default` are asked. iPhone/iPad outside the
  Home Screen app get the Add to Home Screen steps instead. State lives in
  localStorage (`zs.push.ask`).
- **Presence** (`components/wellness/PushPresence.js`, in the layout): on every
  visible open it clears the app badge, records the first open time of the day
  (`zs.push.opens`, last 14 days, never sent) and, if this device is subscribed,
  posts `{ endpoint }` to `/api/push/seen` at most once an hour (`zs.push.seen`).
- **Timing hint** (Reminders card): when the median first open is more than 45
  minutes from the morning reminder (at least 5 days of data, clamped to 05:00–11:00,
  rounded to 5 minutes), one tap moves it and re-saves the subscription; *Keep*
  remembers the choice (`zs.push.hint`).
- **Service worker** (`worker/index.js`, parsing in `worker/payload.js`): accepts the
  declarative shape and the flat one, keeps links on our origin, sets the app badge
  for morning and sky (from `app_badge` at the top level or inside `notification`),
  posts `{ kind, endpoint, locale }` to `/api/push/opened` on a tap and `{ kind, locale }`
  to `/api/push/closed` on a dismiss, without delaying navigation. A count that fails
  offline is kept (exact body, in the `zs-app` cache at `/__zs/pings.json`, at most 50) and
  resent on the next push, tap, app open (`ZS_FLUSH_PINGS` from PushPresence) or Background
  Sync (`zs-pings`, Chromium). The status-bar badge is `/icons/badge-96.png` (white on
  transparent; Android uses only its alpha).
- **Updates** (`components/AppUpdate.js`, `lib/pwa/update.js`): sw.js no longer takes over
  open pages by itself (`workboxOptions.skipWaiting: false`); the app asks or switches at a
  safe moment, so the push handlers above are always those of the version that is running.
- **Counters** from the app: `push_soft_ask` (`shown`, `yes`, `later`, plus
  `shown-ios` / `later-ios`), `push_perm` (`granted`, `denied`, `dismissed`).

## Environment variables

| Name | Where | Secret? |
|---|---|---|
| `DATABASE_URL` | Vercel (Production + Preview) | yes (sensitive) |
| `VAPID_PUBLIC_KEY`, `NEXT_PUBLIC_VAPID_PUBLIC_KEY` | Vercel (all) | no |
| `VAPID_SUBJECT` | Vercel (all) | no; update to the new domain or a `mailto:` |
| `VAPID_PRIVATE_KEY` | Vercel (Production + Preview) | **yes** |
| `CRON_SECRET` | Vercel (Production + Preview) **and** Neon Function `pushtick` env | **yes** |
| `TARGET_URL` | Neon Function `pushtick` env | no (`https://<production domain>/api/push/cron`) |
| `NEXTAUTH_SECRET` | Vercel (Production + Preview) | **yes**; accounts (sign-in sessions), and the rate limiter derives its address-hash salt from it (below) |
| `RATE_LIMIT_SECRET` | Vercel, optional | **yes**; not needed. Only an override for the rate-limit salt |

**Rate-limit salt** (`lib/ratelimit.js`): the limiter stores `sha256(salt | UTC day | address)`, never the
address, so a bucket is stable for the UTC day and changes the next. The salt is `RATE_LIMIT_SECRET` when
set; otherwise HKDF-SHA256 of `NEXTAUTH_SECRET` with the fixed label `zodiac/ratelimit/v1` (one-way and
domain-separated: it reveals nothing about `NEXTAUTH_SECRET`). Only when neither
is set does it fall back (derived from `CRON_SECRET`, or a constant) and log
`rate limit: neither RATE_LIMIT_SECRET nor NEXTAUTH_SECRET is set`, once per instance. Setting, removing
or rotating either secret only starts the current windows afresh (the limits are per minute).

Changing env vars on Vercel takes effect on the **next deployment**.

## Sleep gate (why most ticks don't touch the database)

Neon's free plan gives about 100 compute-hours a month. The compute (0.25 CU) suspends only after
5 minutes without a query, so a cron tick that queried every 5 minutes kept it awake all month
(December 2026: ~441 h awake, ~110 CU-hours, and the project was cut off on 30–31 December).
`/api/push/cron` now asks `lib/push/wake.js` first:

- **State** (Next.js Data Cache, tag `push-next`; never the database): `{ at, computedAt }`, where
  `at` is the earliest `next_at` over `push_reminders` (jitter included; null when there are none)
  and `computedAt` when the database was read. The cache writes an entry once per key, so the
  state is a chain: a **root** (read from the database on a miss) and **links**, one per tick that
  ran the sender (`link(prev)` = the state after that run, read while the database is awake anyway).
- **Tick**: walk root → links to the newest state (cache reads only). If `now < at` and the state
  is younger than `MAX_AGE_MS` (3 h), answer `{ ok: true, asleep: true, nextAt, checkedAt }`:
  **no query**. Otherwise run `sendDue()` once and store the new state. Timing is as before: a
  reminder goes out in the first tick at or after its `next_at`.
- **Invalidation**: `saveSubscription()` (turn on, change times, sign panel, the move page, all
  through `POST /api/push/subscribe`) and `markSeen()` when it brings an asleep device's parked
  reminders back call `scheduleChanged()` → `revalidateTag('push-next')`: the whole chain is dropped
  and the next tick reads a new root (one query). Writes that can only make the next wake later or
  leave it alone (sign, pause/resume, delete, test, account link/delete, retention, the sender
  itself) don't; `tests/unit/pushwake-writes.test.mjs` scans the code and fails on a new write to
  `push_subscriptions` / `push_reminders` that neither invalidates nor is listed with its reason.
- **Safety net**: a state older than 3 hours counts as due, so the database is read at least every
  3 hours while nothing else reads it (this is also when retention runs: it is part of `sendDue()`,
  so it now runs on every sender run instead of every 5 minutes). A missed invalidation (a lost
  `revalidateTag`, or a tick that read the database just before a write and stored its state just
  after the write's invalidation) can therefore delay a reminder by at most 3 h + one tick, never
  drop it: rows due earlier than the stale state's `at` but not before it was read (less 5 minutes
  of jitter slack) may go out up to 3 h 35 min late instead of 30 minutes (`graced` in the cron
  log; `staleMs` in `decide()`). This does not depend on the stale state surviving: if the chain is
  dropped before the safety net fires (another device saves and its invalidation works, `?force=1`,
  a manual purge), the fresh root already sees the held row as overdue, and a run from a root, a
  forced run or a `missing`/`walk-max` run lets every row due in the 3 h 10 min before the root was
  read go out up to 3 h 35 min late (`rootGrace`). The price: after a cron or database outage that
  ends with a fresh root, such rows are sent late instead of dropped. A reminder sent later than
  the usual 30 minutes is also checked at its send time: not inside quiet hours (`quiet`), not on
  the next local day (`stale`), and it counts as an evening send if it now lands after 18:00. Why 3 hours: each safety read is a wake (~5 min awake); at 1 h it
  costs ~60 h a month with one subscriber, at 3 h ~20 h, and a longer net would let a held-back
  reminder drift further.
- **Monthly account retention** rides the gate: on a tick that queried the database anyway (root read
  or sender run), after the sender, the route gives `lib/account/monthly.js` its chance (once a month
  from the 2nd 03:20 UTC; markers in the Data Cache, tag `account-retention`, not `push-next`). Idle
  ticks never reach it. See docs/ACCOUNTS.md "Schedule".
- **Cross-region**: on the Hobby plan every function runs in the project's one function region
  (`iad1` unless changed), whatever edge region the request came in through, so the cron call and
  user requests share one regional Data Cache; Vercel documents tag expiry as propagated to all
  regions within 300 ms. Not verified: that Next 15's `revalidateTag` uses that same path, and
  whether Preview deployments share the production Data Cache. The gate does not rely on either
  beyond "usually": the safety net above bounds the damage to a delay.
- **Self-hosted / locally** (`next start`): the cache is on disk in `.next/cache/fetch-cache`, but a
  `revalidateTag` is only remembered in the process's memory, so a restart would forget it and
  trust a state from before the write. Off Vercel (no `VERCEL` env var) the root is therefore keyed
  by a per-process boot id: the first tick after each start reads the database once. On Vercel the
  key is fixed (cold starts are frequent there and must not wake the database).
- **Cost** (`tests/load/wake-month.mjs`, a simulated month with the real sender): the reminder
  system keeps the database awake ~23 h a month with 1 subscriber, ~34 h with 10, ~69 h with 100
  and ~150 h with 1 000 (was 720 h at any size). See "Database wake-ups" below for everything else.

**Force a tick** (run the sender now, whatever the gate says, and drop the cached state):
`curl -X POST -H "Authorization: Bearer $CRON_SECRET" "https://<domain>/api/push/cron?force=1"`.

**Troubleshooting**

- *A reminder came late*: look for `graced` > 0 in the `push cron` log line (a stale gate held it
  back), or `asleep` answers with a `nextAt` later than the reminder in the Neon `pushtick` log.
  Forcing a tick is safe here: a forced run keeps the longer late window, so it sends a held
  reminder now instead of dropping it. If it keeps happening, invalidation isn't reaching the cache (check that the write path calls
  `scheduleChanged()`, and the Vercel logs for `push wake invalidate failed`).
- *Every tick runs the sender*: each answer has `hops` (cached states walked). If `ran` is `missing`
  or `walk-max`, the cache isn't keeping entries (Data Cache disabled or full); sends still happen,
  only the database stays awake as before.
- *Clear the gate by hand*: `?force=1` as above, or `vercel cache invalidate --tag push-next`. Do this
  after restoring or replacing the database (a Neon branch restore, a new `DATABASE_URL`): the cached
  state describes the old one, and without it reminders would wait for the 3-hour safety net.
- *Locally*: `rm -rf .next/cache/fetch-cache` clears it; `tests/load/wake-http.mjs` runs the gate in
  `next start` and counts queries.

## Database wake-ups

Anything that queries Neon wakes it for at least 5 minutes. After the sleep gate:

| Source | When | Wakes (rough) |
|---|---|---|
| `/api/push/cron` | a reminder due, a write invalidated the gate, or 3 h without a read | ~240 a month (1 subscriber) to ~1 200 (1 000); was 8 640 |
| `/api/e` usage counters | each page view that sends counts (rate-limit row + `daily_counts` upsert) | one per visit; the main source once there is traffic |
| `/api/push/seen` (app open, ≤ 1 an hour per device), `opened`, `closed` | app opens, notification taps and dismissals | one per open |
| Rate limiter (`lib/ratelimit.js`) | every limited API call (one upsert; 2 % also prune) | same request as the call's own work |
| Accounts (`/api/me`, `/api/me/data`): `getUser`, `touchUser` (≤ 1 write a day), data | sign-in checks and sync | on open, on focus, every 2 min while a signed-in tab is visible **and in use** (a tab untouched for 5 min stops polling) |
| Family copy, feedback, referral, subscribe/pause/sign/test | when used | one per action |
| `/api/health` | only with `?db=1` (cached 30 s per instance) | none by default |
| Account retention (`lib/account/monthly.js`) | once a month (from the 2nd, 03:20 UTC), only on a cron tick that already queries the database | none of its own (rides an existing wake; one extra query then) |
| `/api/stats` (owner) | when the owner looks | rare |

The Neon Function `pushtick` runs outside the database compute and does not
query it (to be confirmed in Neon's usage graph after the change). Simulated (same tool, 2 % of
subscribers changing settings a day and most opening the app daily): all sources together ≈ 24 h
(1 subscriber), 47 h (10), 170 h (100), 330 h (300), 405 h (500) and 480 h (1 000) a month. At 0.25 CU,
100 CU-hours is 400 awake hours, so **the free plan runs out at roughly 500 subscribers** (earlier with
many visitors who aren't subscribed, as each visit's usage counters wake the database).

## Operations

- **Logs:** Vercel → project → Logs, filter `push cron` (prints why it ran, `due`/`max-age`/`forced`, and `{due, sent, skipped, quiet, deferred, gone, failed, late, graced, pruned, batches, reasons}`). Ticks with nothing due log nothing; their answer (`{asleep: true, nextAt}`) is in the Neon `pushtick` log.
- **Health:** `GET /api/stats` (owner only) → `daily_counts`: open rate per kind = `push_open` / `push_sent`;
  watch `push_skip` reasons and `push_off` (weekly opt-out target below 1 %).
  Neon → Functions → `pushtick` → Logs (prints the HTTP status of each tick).
- **Pause all reminders:** disable the Neon trigger `push-reminders-every-5-min`.
- **Roll back a bad deployment:** docs/ROLLBACK.md (Instant Rollback, rolling forward, `?force=1` after, error alerts).
- **Send now:** `POST /api/push/cron?force=1` with the cron secret (see "Sleep gate").
- **Rotate the cron secret:** set a new `CRON_SECRET` in Vercel *and* the Neon function, redeploy Vercel.
- **Rotate VAPID keys:** existing subscriptions are tied to the old public key; after
  rotating, every user must turn notifications on again. Avoid unless the private key leaked.
- **New domain:** update `TARGET_URL` in the Neon function and `VAPID_SUBJECT` in Vercel.

## Limits to know

- iPhone/iPad: Web Push works only when the site is **added to the Home Screen** (iOS 16.4+).
  The UI explains this.
- The Neon scheduler fires every 5 minutes, plus the 0–4 minute per-device jitter, so a reminder can
  arrive up to ~9 minutes after its time.
- Endpoints for `seen` / `opened` / `closed` are same-origin only, rate-limited (`pushping`, 30 a minute
  per address hash) and accept `navigator.sendBeacon` (text/plain JSON). They reply 204.
