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
   ─▶ POST /api/push/cron (Bearer CRON_SECRET) ─▶ sendDue(): claim due rows in bulk, decide, write back, send
```

## Pieces

| Piece | Where |
|---|---|
| Scheduling maths (local time + IANA zone → UTC, DST-safe) | `lib/push/schedule.js` |
| Send-or-skip rules: caps, tiers, merge, TTL/urgency/topic, jitter (pure) | `lib/push/policy.js` |
| Storage, validation, sending, counters, cron auth | `lib/push/server.js` |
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

For visitors who only chose "Remember my sign" (`zs.mySign`). The button "Morning reminder for {sign}"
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
   A device not opened for 180 days is deleted at the start of each run. A new subscription starts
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

Changing env vars on Vercel takes effect on the **next deployment**.

## Operations

- **Logs:** Vercel → project → Logs, filter `push cron` (prints `{due, sent, skipped, quiet, deferred, gone, failed, batches, reasons}`).
- **Health:** `GET /api/stats` (owner only) → `daily_counts`: open rate per kind = `push_open` / `push_sent`;
  watch `push_skip` reasons and `push_off` (weekly opt-out target below 1 %).
  Neon → Functions → `pushtick` → Logs (prints the HTTP status of each tick).
- **Pause all reminders:** disable the Neon trigger `push-reminders-every-5-min`.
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
