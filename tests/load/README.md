# Load tests (local only)

Repeatable load tests: the push sender (`sendDue()` in `lib/push/server.js`, what the 5-minute
cron runs) and the public HTTP APIs. They run **only against a local Postgres and a local
`next start`**. `lib/pg.mjs` refuses any database that isn't a local socket or localhost, and
`http.mjs` refuses any base URL that isn't localhost. They never call Neon, Vercel, the live site or
a real push service, and they use no new dependencies (plain Node 22; `pg` is loaded from outside the app,
see below).

## Setup

- A local PostgreSQL 16. Default connection: `postgresql://postgres@localhost/postgres?host=/tmp&port=55432`.
  Set `LOAD_PG` to use another one, e.g.
  `LOAD_PG='postgresql://postgres@localhost/postgres?host=/var/run/postgresql&port=5432'`.
  Each run drops and recreates its own database (`--db`, default `load_db` / `load_http_db`; never
  `signpush` or `postgres`), then applies `tests/load/base-schema.sql` (the tables that predate
  `neon/migrations/002`) and every `neon/migrations/*.sql` in order.
- The `pg` driver, which is not an app dependency: `npm i --prefix /tmp/pgdeps pg` and
  `PG_MODULE_DIR=/tmp/pgdeps`, or `npm i --no-save pg`.
- For the HTTP test: a production build (`npx next build`).

## 1. Push sender: `tick.mjs`

```
node --import ./tests/alias.mjs tests/load/tick.mjs --n 1000,10000,100000 [--out results.json]
```

For each N it seeds N subscriptions shaped like the audience (`lib/seed.mjs`): 60 % hi, 25 % en, 15 % bn.
85 % are in India time and the rest in Dhaka, New York, London or Dubai. Half chose a sign. 35 % have
quiet hours, 2 % are paused, and open times cover every fatigue tier. Morning reminders are bunched at the
default 07:30 (the worst case for one tick), and some devices also have sky, week, mantra or log reminders.
Each device gets real P-256 push keys. The test then runs 18 cron ticks 5 minutes apart from
07:00 India time, each as `sendDue(simulatedNow)`, against a **fake push service** (`__setSender`). The
fake does the real payload encryption and VAPID signing (the CPU cost), then waits 20–200 ms. 3 % of
sends fail (410, 429 or 500, a third each, fixed per device and kind so two runs can be compared send
for send), and 0.1 % hang until the 10 s timeout. Every database round trip gets 20 ms added to
stand in for the HTTP hop to Neon.

Per tick it reports wall and CPU time, rows claimed, sends, outcomes, reminders put back for the next tick,
reminders dropped as more than 30 minutes late (`stale`), rows/s and sends/s, database round trips and
their time, the backlog left due, peak RSS, and whether the tick fits in the route's `maxDuration`
(read from `app/api/push/cron/route.js`, 60 s). Over the whole run it checks that **no device gets two
mornings** and that no device goes over the daily cap of 2, in the deliveries and in the database. The
exit code is 1 if either check fails.

Options: `--latency 20-200`, `--errors 0.03`, `--slow 0.001`, `--rtt 20`, `--ticks 18`, `--overlap`
(two `sendDue` at once on every tick, like a doubled cron call), `--no-encrypt`,
`--concurrency/--batch/--budget` (passed to `sendDue`), `--explain` (query plans of the claim,
siblings and retention queries), `--impl lib/push/x.js` (another copy of the sender), and `--dump file`
(the delivered `(endpoint, kind)` list, to diff two versions).

## 2. HTTP APIs and pages: `http.mjs`

```
node tests/load/http.mjs --port 4261 [--c 10,50,200] [--duration 8] [--rtt 10] [--out results.json]
```

It starts `next start` on the production build with `NODE_OPTIONS=--import tests/load/neon-fetch.mjs`.
That preload answers the app's Neon HTTP queries (`@neondatabase/serverless` → `https://api.<host>/sql`)
from the local Postgres, in Neon's JSON shape, with `--rtt` ms added per query. Push and accounts run
as configured: throwaway VAPID keys, and the local test sign-in with the in-memory account store. The test
then loads `/api/health`, `/api/e`, `/api/push/subscribe` (new and repeat devices, with and without
sign or quiet hours), `/api/push/opened`, `/api/me`, `/`, `/signs/leo`, `/horoscope` and `/hi`. Each runs for 8 s
at each concurrency, with every request from its own address. It reports p50/p95/p99/max latency,
req/s, the error rate (anything other than the endpoint's normal answer or 429) and database queries per
request. Last, it floods subscribe, e, opened and me from **one address** (600 requests at
concurrency 50) and checks that the rate limiter answers 429 with `Retry-After`, never a 5xx. The exit
code is 1 on any error, or if a flood was not limited.

## 3. Sleep gate: `wake-http.mjs` and `wake-month.mjs`

The push cron's sleep gate (`lib/push/wake.js`, docs/PUSH.md "Sleep gate").

```
node --import ./tests/alias.mjs tests/load/wake-http.mjs --port 4402
node --import ./tests/alias.mjs tests/load/wake-month.mjs --n 1,10,100,1000 [--days 30] [--max-age 60,120,180] [--out file.json]
```

`wake-http.mjs` starts `next start` on the production build with the `neon-fetch.mjs` preload and
counts the queries of each request: idle `/api/push/cron` ticks make none, a subscribe invalidates
(the next tick reads the database once), a due reminder runs the sender in the first tick after its
time, the tick after that walks the cached chain with no query, `?force=1` runs the sender, a
restart right after a subscribe does not bring back the old state, and
`/api/health` makes no query without `?db=1`. Last, it restarts the server with its clock moved to the
15th of next month (`clock-offset.mjs`, a test-only preload) and checks the monthly account retention on
the cron: it runs once on the first tick that queries, later idle ticks make no query, a forced tick
and a restart find it done (no rerun), and the manual `/api/account/retention?dry=1` still answers.
Then, two months on, it makes every read of `users` fail (a view that divides by zero, restored
afterwards) and checks that a failed run is not started again the same UTC day (`"retention":"claimed"`,
no accounts query, also after a restart: the claim is really read from the Data Cache) and that the
next day runs it. It takes about a minute (it waits for a real minute to pass). Exit code 1 on any failed check.

`wake-month.mjs` seeds N subscribers (`lib/seed.mjs`), simulates app opens (most people, most days)
and settings changes (2 % a day), and runs a month of 5-minute ticks through the gate with the real
sender on a simulated clock. Each moment that queried the database keeps the compute awake for 5
minutes; the union of those is the awake time, printed before (every tick queried) and after, for
the reminder system alone, for the user requests alone and for both.

The same gate, against Postgres without Next.js, with pg_stat_statements counting statements:
`tests/db/wake.test.mjs` (needs `shared_preload_libraries=pg_stat_statements`); its tests (6)–(7) cover
the monthly account retention on the cron (once a month from the 2nd 03:20 UTC, zero queries on idle
ticks, a rerun after a lost marker sends no second notice).

### Results (1 Jan 2027, 30 days, MAX_AGE 3 h; rerun after the grace fixes)

| subscribers | sender runs (due / 3 h safety) | reminder system: awake h before → after | cold starts | user requests alone | all: before → after | CU-hours (0.25 CU) |
|---|---|---|---|---|---|---|
| 1 | 239 (29 / 210) | 720 → 22.5 | 241 | 1.8 | 720 → 24.3 | 6.1 |
| 10 | 364 (187 / 177) | 720 → 34.3 | 369 | 13.8 | 720 → 47.1 | 11.8 |
| 100 | 712 (629 / 83) | 720 → 69 | 716 | 117.5 | 720 → 170.8 | 42.7 |
| 300 | 1 040 (972 / 68) | 720 → 106.4 | 1 052 | 278.2 | 720 → 328.7 | 82.2 |
| 500 | 1 143 (1 081 / 62) | 720 → 120.9 | 1 097 | 366.2 | 720 → 405 | 101.3 |
| 1 000 | 1 316 (1 257 / 59) | 720 → 151.8 | 1 194 | 452 | 720 → 479 | 119.8 |

With a 1-hour safety net: 67 h (1 subscriber), 79 h (10), 101 h (100), 169 h (1 000) for the reminder
system; 2 hours: 34, 48, 77, 153. No reminder was dropped as stale in any run. The free plan (100
CU-hours = 400 h at 0.25 CU) runs out at about 500 subscribers, mostly because of their own app opens.

## Results (31 Dec 2026, 4-core sandbox, Node 22)

### Push sender: before → after

"Before" is `v2` at `c7b1c1c`; "after" is this branch. Same harness, same seed, same fake push service.

| N subscribers | | worst tick | most sends in a tick | best sends/s | CPU per send | DB round trips per 1000 claimed | peak RSS | mornings delivered | mornings dropped (> 30 min late) | two mornings / over cap |
|---|---|---|---|---|---|---|---|---|---|---|
| 1 000 | before | 1.8 s | 454 | 257 | 3.5 ms | 64 | 235 MB | 526 | 0 | 0 / 0 |
| | after | 0.8 s | 454 | 563 | 1.7 ms | 64 | 108 MB | 526 | 0 | 0 / 0 |
| 10 000 | before | 48.7 s | 3 187 | 265 | 2.6 ms | 12 | 421 MB | 5 099 | 0 | 0 / 0 |
| | after | 12.8 s | 4 366 | 603 | 0.8 ms | 11 | 171 MB | 5 099 | 0 | 0 / 0 |
| 100 000 | before | 54.0 s | 7 612 | 163 | 2.7 ms | 6 | 429 MB | 42 175 | **16 001** | 0 / 0 |
| | after | 53.4 s | 44 278 | 830 | 0.6 ms | 7 | 236 MB | 51 347 | **0** | 0 / 0 |

At 100 000 subscribers, the 07:30 rush is 69 370 due rows and 44 278 sends. Before, it took 14 ticks
(07:35 to 08:20), with a backlog of 63 000 rows. A third of those mornings then arrived more than 30
minutes late and were dropped. After, all of it goes out in the 07:35 tick. At 10 000, every delivery is
identical before and after (`--dump` diff), and two overlapping runs (`--overlap`) deliver the same set,
with no doubles. Every tick fits in the 60 s limit. Each claim
(`ORDER BY next_at LIMIT 1000 FOR UPDATE SKIP LOCKED`) is an index scan on `push_reminders_next_at`
taking about 1 ms. The siblings query uses the primary key, and retention uses
`push_subscriptions_last_open_at`. No index was missing, so **this branch has no migration**.

What was slow, and what changed:

1. **Batch barrier.** Each batch of 1000 waited for its slowest send before the next claim. One
   push service that hangs until the 10 s timeout (0.1 % of sends) stalled every batch for 10 s, so a
   45 s tick managed 4–7 batches. Now sends stream through one pool (`stream()`): the next batch is claimed and
   decided while half of the current one is still waiting, so a hung request holds one slot.
2. **Time-zone formatter rebuilt on every call.** `partsIn()` built a new `Intl.DateTimeFormat`
   (~50 µs) several times per reminder (local day, quiet hours, next time). It is now cached per zone
   (~3 µs; `nextFor` dropped from 146 µs to 9 µs). That made decisions and seeding about 4× cheaper.
3. **Pool of 64.** Measured at 100 000 with the streaming pool: 64 → ~450 sends/s, 128 → ~850,
   256 → ~1300 (about 0.5 ms of CPU per send, so 256 uses about 60 % of one core). The default is now 128.
4. Already fine: the timeouts were set (web-push `timeout` plus a backstop race), writes were batched
   (`unnest`, about 7 round trips per 1000 rows), memory was bounded, and runs were safe to overlap.

### HTTP (after; `--rtt 10`)

| endpoint | c=10 p50 / p99 | c=50 p50 / p99 | c=200 p50 / p99 | req/s (c=50) | DB queries per request | errors |
|---|---|---|---|---|---|---|
| /api/health | 13 / 44 ms | 47 / 103 ms | 93 / 6720 ms | 969 | 0 (probe cached 30 s) | 0 |
| /api/e | 27 / 58 ms | 82 / 166 ms | 297 / 3944 ms | 575 | 2 | 0 |
| /api/push/subscribe | 41 / 64 ms | 143 / 225 ms | 571 / 3655 ms | 343 | 3 | 0 |
| /api/push/opened | 38 / 57 ms | 105 / 197 ms | 446 / 4611 ms | 457 | 3 | 0 |
| /api/me | 15 / 36 ms | 69 / 152 ms | 185 / 6542 ms | 678 | 1 | 0 |
| / , /signs/leo, /horoscope, /hi | 53–77 / 98–160 ms | 229–309 / 570–1059 ms | ~1 s / 3–7 s | 150–223 | 0 | 0 |

All of these run in one local Node process sharing 4 cores with Postgres. At c=200 the p99 is queueing
in that one process, not errors. On Vercel the static pages come from the CDN and the APIs scale out
across instances. There were no errors at any level.

Rate limiter under a one-address flood (600 requests at c=50): subscribe 580, e 480, opened 570 and
me 480 were answered 429 with `Retry-After`, and none got a 5xx. **Change:** an instance that has seen a
bucket go over its limit now answers 429 from memory until that window ends. The count only grows
within a window, so the answer is the same. Database queries per request in the flood dropped from
1.08 to 0.15 (subscribe), 1.12 to 0.18 (opened), 1.03 to 0.24 (me) and 1.22 to 0.45 (e).

## Capacity

- **One cron tick now sends about 38 000 notifications** (850/s × the 45 s budget; with 20–200 ms push
  latency and 20 ms per database round trip). A 07:30 rush of up to about 60 000 reminder subscribers
  goes out in one tick. Each later tick (every 5 minutes) adds another 38 000 before the 30-minute
  "late" cut-off, which is roughly 200 000 reminders in a rush window.
- The worst tick at 100 000 ran 53 s: the 45 s budget, then the last sends finishing within their
  10 s timeout. That is inside the 60 s `maxDuration`, but close.

### At 10 lakh (1 000 000) daily users

Assume 30–50 % turn reminders on, so 3–5 lakh subscribers, and about 65 % of them due in the 07:30 window
(India time, default time). That is 2–3 lakh due rows and 1.3–2 lakh sends in a few minutes, 4–6× what
one tick sends. In order of payoff:

1. **Fan out the tick.** `FOR UPDATE SKIP LOCKED` plus the compare-and-set already make parallel runs
   safe (`--overlap` proves no doubles). Have the Neon trigger, or the cron route itself, start 4–8
   parallel invocations of `/api/push/cron`. Each adds about 850 sends/s.
2. **Spread the rush.** Widen the per-device jitter from 0–4 minutes to about 0–20 minutes for the
   default 07:30, or vary the suggested default time. The same capacity then covers 4 ticks, not 1.
3. **Raise `maxDuration` to 300 s** (Vercel Fluid compute) and `BUDGET_MS` to match, and/or concurrency
   to 256 (~1300/s measured). Cache the VAPID JWT per push-service origin: web-push signs one per send,
   about 0.17 of the 0.3 ms crypto cost.
4. **Skip claiming sky rows on days without an event.** Every sky reminder (40 % of devices) is claimed
   and skipped each day, 33 000 rows at 100 000 subscribers. Scheduling the sky row's `next_at` for the
   next event day would remove that work.
5. Database: the claim stays an index range scan, and round trips grow with batches, not devices.
   `push_reminders` would hold about 1 million rows, which is fine. For production indexes, always use
   `CREATE INDEX CONCURRENTLY`.
   On the API side, the rate limiter writes one `rate_hits` row per address per window (millions a day).
   Its 2 % clean-up delete uses `rate_hits_window`. Consider a daily partition or `UNLOGGED` if it grows.
