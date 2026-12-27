# Push reminders: strategy (v3)

Goal: reminders people *keep on* for years. One notification that is useful beats
three that are ignored. Every rule below exists to protect the opt-in, because a
blocked permission can almost never be won back on the web.

Principles: **earned permission, few messages, real content, quiet when ignored,
measure everything, store nothing personal.**

## 1. Earn the permission (client)

- Never ask on page load. Ask only after a *value moment*: the first profile is
  saved, the first ritual is ticked, or the person opens Today on a second day.
- Use a **soft ask** first: an inline card (not a modal) on Today:
  "Get your horoscope at 7:30 each morning?" with a preview of a real notification
  for their sign, a time picker and *Turn on* / *Not now*. Only *Turn on* calls
  `Notification.requestPermission()`.
- *Not now* hides the card for 14 days; after the second *Not now* it never
  appears again (the Reminders card in settings stays available).
- iPhone/iPad outside the Home Screen app: the card explains *Add to Home Screen*
  first instead of offering a button that cannot work.
- Permission `denied`: show the one-line "turn it on in browser settings" hint only
  inside the Reminders card, never as a nag.
- Sign reminders (docs/PUSH.md "Sign reminders"): visitors with only a remembered sign
  get a "Morning reminder for {sign}" button on the sign page, the horoscope "Your day"
  and the home card. It is a soft ask that opens only on a tap (preview, time picker,
  *Turn on* / *Not now*); nothing is shown or asked on load, and nothing is snoozed or nagged.

## 2. Few messages by default

New subscriptions start with:

| Kind | Default | When |
|---|---|---|
| `morning` | on, 07:30 | daily horoscope, lucky colour and number |
| `sky` | on, 08:15 | **only** on event days: retrograde stations, eclipses, and now Ekadashi, Purnima, Amavasya and Sankranti |
| `week` | on, Monday 08:00 | week ahead |
| `recap` | **off** | Sunday recap (opt-in) |
| `mantra` | **off** | evening mantra (opt-in) |
| `log` | **off** | evening check-in (opt-in) |

Existing people keep exactly what they chose.

## 3. Hard caps (server)

- **At most 2 notifications per local day** per device, and **at most 1 between
  18:00 and quiet hours**. When more are due, priority decides:
  `sky` > `morning` > `week` > `recap` > `mantra` > `log`. On a sky day the sky alert
  and the morning horoscope merge into one notification (the sky line leads): when the
  morning reminder is later the same day (within 3 hours), the sky alert waits for it.
  The win-back message obeys these caps too.
- Quiet hours (default 22:00–07:00) and *Pause* work as before.
- Never two notifications within 90 minutes of each other.
- Quiet hours and the evening slot follow the time the person chose, not the jitter.
- A delivery that fails (push service error or timeout) does not count against the caps.

## 4. Don't remind people who already came

The app tells the server, at most once per hour while open, that this device was
active (`POST /api/push/seen`, endpoint only). Then:

- `morning` is skipped if the app was opened since 04:00 local today.
- `mantra` / `log` are skipped if the app was opened in the last 3 hours.

## 5. Back off when ignored (fatigue tiers)

Tracked per device: `last_open_at` (app opened) and `unopened` (notifications in a
row that were not tapped). Tapping a notification or opening the app resets
`unopened` to 0 and returns the device to **active**.

| Tier | Condition | What is sent |
|---|---|---|
| active | default | everything the person chose, within the caps |
| cooling | `unopened` ≥ 5 **or** no open for 7 days | `morning` on alternate days, `sky`, `week` |
| dormant | no open for 21 days | `sky` and `week` only (max 1 a week) |
| win-back | no open for 28 days, once | one message: "Your month ahead is ready" |
| asleep | no open for 45 days | nothing (looked at again weekly); resumes automatically when the app is opened |

Turning reminders on is not counted as an open (the first morning still arrives).
A device where the app has not been opened for **180 days** is deleted.

## 6. Better delivery

- **Declarative Web Push** payload (`web_push: 8030`, Safari 18.4+): the system shows
  the notification even if the service worker cannot run; our worker still
  personalises it where it can. The worker accepts both the old and new shape.
- `TTL` per kind (stale reminders are worse than none): morning until 11:00 local
  (max 4 h), sky 6 h, week/recap 6 h, evening kinds 1 h. `urgency: low` for weekly
  kinds, `normal` otherwise. A `topic` per kind so an offline phone receives only the
  newest one.
- 0–4 minutes of stable per-device jitter so a million 07:30 reminders don't all
  leave in the same second; the person still sees "about 7:30".
- App badge: the worker sets `setAppBadge(1)` when a morning or sky notification
  arrives; the app clears it when opened.
- Throughput: claim due rows in bulk (`FOR UPDATE SKIP LOCKED`, 1000 at a time),
  send with a pool of ~64 concurrent requests, loop for up to ~45 s per tick. Each
  request times out after 10 s; reminders not started when the budget runs out go back
  in the queue; counters are written after every batch.

## 7. Better timing (on device, private)

The app keeps the last 14 local open times on the device only. If the person
usually opens the app more than 45 minutes away from their morning reminder, the
Reminders card offers one tap: "You usually open around 8:40. Move your morning
reminder?" Nothing about open times leaves the phone.

## 8. Measure (privacy-first counters)

Daily counters only, no ids: `push_sent`, `push_open`, `push_skip` (by reason:
cap, seen, tier, quiet, stale), `push_close` (dismissed), `push_soft_ask`
(shown / yes / not-now), `push_perm` (granted / denied), all bucketed by kind.
Health targets: open rate per kind, and weekly opt-out rate below 1 %.

## 9. Privacy

Stored per device, linked to nothing else: push address and keys, language,
timezone, chosen times, quiet hours, pause, and now `last_open_at`, `unopened`,
the count of notifications sent today, and when the win-back was sent, and the sun
sign if you turned on a reminder for it (one of twelve, not a birth date). No names,
no profiles. Turning notifications off deletes all of it; so does 180 days without
opening the app. The privacy page says so
in en/hi/bn.
