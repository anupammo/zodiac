# Push notifications: how it works

Daily reminders (morning, water, lunch, afternoon water, move, log, wind-down) and a
Sunday weekly recap are delivered as Web Push notifications at the times each person
chose, in their own timezone, even when the app is closed. People can set quiet hours
(default 22:00–07:00) and pause everything until tomorrow morning.

```
Browser (Today page)                 Vercel (Next.js)                         Neon (Singapore)
 ─ Turn on notifications ─▶ POST /api/push/subscribe ─▶ push_subscriptions + push_reminders
 ─ Turn off ─────────────▶ DELETE /api/push/subscribe ─▶ rows deleted (cascade)
 ─ Send a test ──────────▶ POST /api/push/test ─────▶ web-push ─▶ browser push service ─▶ device
 ─ Pause / resume ───────▶ POST /api/push/pause ────▶ push_subscriptions.paused_until

Neon scheduled trigger (every 5 min, UTC) ─▶ Neon Function "pushtick"
   ─▶ POST /api/push/cron (Bearer CRON_SECRET) ─▶ sendDue(): claim due rows, advance next_at, send
```

## Pieces

| Piece | Where |
|---|---|
| Scheduling maths (local time + IANA zone → UTC, DST-safe) | `lib/push/schedule.js` |
| Storage, validation, sending, cron auth | `lib/push/server.js` |
| API routes | `app/api/push/{subscribe,test,pause,cron}/route.js` |
| Service worker `push` / `notificationclick` handlers | `worker/index.js` (bundled into `/sw.js` by next-pwa) |
| UI (Reminders card on Today) | `components/wellness/TodayView.js` → `Reminders` |
| Scheduler tick | `neon/pushtick/index.mjs`, deployed as Neon Function `pushtick` |
| Database | Neon project `zodiac` (`crimson-butterfly-02683024`), branch `main` |

## Data stored (and nothing else)

`push_subscriptions`: endpoint, p256dh, auth, locale, timezone, quiet hours (start/end), paused-until, timestamps.
`push_reminders`: subscription id, kind, local time (HH:MM), next send time (UTC).
Schema changes live in `neon/migrations/` (additive; safe to re-run).
No names, birth dates, profiles or health data. Turning notifications off deletes
the rows; a 404/410 from the push service deletes them automatically.

## Delivery rules

- Each due row is **claimed** (its `next_at` moved to the next day with a
  conditional `UPDATE`) **before** sending, so overlapping runs never double-send.
- A reminder more than 30 minutes late (e.g. after an outage) is skipped, not sent.
- `recap` is weekly (Sundays, local time); every other kind is daily (`WEEKLY` in `schedule.js`).
- `sky` (08:15 by default) is checked daily but only sent on days with a retrograde station or an eclipse (`skyEventsOn` in `lib/astro`); other days count as `skipped`. Migration `003_sky.sql` adds the kind.
- Inside the person's quiet hours, or while paused, a due reminder is skipped (counted as
  `quiet` in the cron log) and its schedule moves on as usual.
- Messages are localised (en / hi / bn) from `messages/*.json` → `reminders.*`.
- TTL is 1 hour: a phone that is offline longer than that won't get stale reminders.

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

- **Logs:** Vercel → project → Logs, filter `push cron` (prints `{due, sent, skipped, quiet, gone, failed}`).
  Neon → Functions → `pushtick` → Logs (prints the HTTP status of each tick).
- **Pause all reminders:** disable the Neon trigger `push-reminders-every-5-min`.
- **Rotate the cron secret:** set a new `CRON_SECRET` in Vercel *and* the Neon function, redeploy Vercel.
- **Rotate VAPID keys:** existing subscriptions are tied to the old public key; after
  rotating, every user must turn notifications on again. Avoid unless the private key leaked.
- **New domain:** update `TARGET_URL` in the Neon function and `VAPID_SUBJECT` in Vercel.

## Limits to know

- iPhone/iPad: Web Push works only when the site is **added to the Home Screen** (iOS 16.4+).
  The UI explains this.
- The Neon scheduler fires every 5 minutes, so a reminder can arrive up to ~5 minutes after its time.
