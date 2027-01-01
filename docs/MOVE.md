# Moving from the old address

ZodiacSign used to live at `https://zodiac-ruddy.vercel.app`. The canonical address is now
`https://zodiac.anupammondal.in` (the origin of `NEXT_PUBLIC_SITE_URL`, see `lib/site.js`).
Both names point at the same Vercel deployment, so the old one still serves the whole app,
and Neon's push cron still calls `https://zodiac-ruddy.vercel.app/api/push/cron`.

Two things broke for people who still use the old address, typically through the app they
installed from it:

1. **Google sign-in.** NextAuth starts on the old host (state and PKCE cookies are set
   there), but Google returns to `https://zodiac.anupammondal.in/api/auth/callback/google`
   (`NEXTAUTH_URL`), where those cookies don't exist: "OAUTH_CALLBACK_ERROR State cookie was
   missing", and the Account page shows `?error=OAuthCallback`.
2. **Device data.** Every origin has its own localStorage, Cache Storage and push
   subscription. Profiles, family, rituals, streaks, badges, the saved sign and the reminder
   records live only under the old origin.

## What happens now

| Where | What |
| --- | --- |
| Old address, any page, data on the phone | A "We've moved to zodiac.anupammondal.in" sheet (`components/move/MoveCard.js`, en/hi/bn) lists what is on the phone and has one button, **Move my data and continue**. "Not now" hides it until the browser closes. |
| Old address, nothing on the phone | No sheet: `location.replace` to the same path and query on the canonical address. |
| The button | Packs the data (below), sets `zs_moved=1` (path `/`, 1 year) on the old address, and opens `https://<canonical>/<locale>/move#d=…`. The old address keeps its data. |
| Old address, "Sign in with Google" | Never starts NextAuth there: it starts the move (`lib/account/client.js` `signInWithGoogle`). With data, the move page leads with sign-in; with none, it opens the canonical `/account?signin=google`, which starts the sign-in at once. |
| Canonical `/[locale]/move` | Reads the fragment, removes it at once (`history.replaceState`) and validates it. Anyone can craft such a link, so nothing is saved yet: it shows what would be added ("Add your data to this phone?", from what would actually change here) with **Add to this phone** / **Not now**, and says to add it only if the person just tapped Move on the old address themselves. Until then the link waits in this tab's sessionStorage (`zs-move-pending`), so a reload still asks. Once confirmed it merges into this phone's copy and lists what moved. Then: **Sign in with Google to back up** (works, this is the canonical host), **Turn reminders back on**, **Rejoin your family** (when the old address had a family link and this phone has none: a link to the family's own invite page, `/family/join#…`, which shows who is in it and asks before joining), **Install the app** (install prompt, or the iOS / browser-menu steps, and how to remove the old app), and Continue. `noindex, nofollow`, not in the sitemap. A visit without a fragment shows the saved summary ("Already moved") or "Nothing to move". |
| Canonical `/account?error=OAuthCallback` | Explains that the sign-in was started on the old address, that it works here, and links to the old address (`?move=1`) to bring the profiles over. On an old address any sign-in error says to open the canonical address. |
| Old address with `zs_moved`, or a crawler | `middleware.js` answers page requests with a **308** to the same path and query on the canonical address. Crawlers are matched by name (`lib/move/crawler.js`: Googlebot, bingbot, link previews…) or by a `<name>bot/<version>` or `(compatible; …bot` token, never by a bare "bot" inside a word: phones such as the CUBOT KINGKONG carry it in their model name (`tests/unit/crawler.test.mjs`). |
| Never redirected on the old address | `/api/*` (the push cron, subscribe/unsubscribe, NextAuth), `/_next/*`, `/_vercel/*`, any path with a file extension (`/sw.js`, `/workbox-*.js`, `/worker-*.js`, `/manifests/*.webmanifest`, icons, `/robots.txt`, `/sitemap.xml`, `/favicon*`), `/offline` and `/<locale>/offline` (the old service worker precaches it), and non-GET/HEAD requests. `?move=1` skips the cookie redirect so the sheet can show again. |

The installed old app (a WebAPK of the old origin) opens its `start_url` on the old host; after
the move that request carries `zs_moved` and is redirected to the canonical address. The sheet
and the move page both tell the person to install the app from the new address and remove the
old one. The install banner (`components/InstallPrompt.js`) is never offered on an old address.

## The old app on the canonical address

After the move, the app installed from the old address (a Chrome WebAPK, or an iOS home-screen
app, of `zodiac-ruddy.vercel.app`) still opens its `start_url` there: `/?source=pwa`, or a
shortcut's `/<page>?source=pwa-shortcut`. The old address sends it here (the 308 above keeps path
and query; with no data, the old page's `location.replace` does the same). The canonical address
is outside the old app's scope, so Android draws the page under a browser bar (close, title,
address) instead of full screen. No code can remove that bar; only installing the app again from
the canonical address can.

So the canonical address shows a small card, **Get the new app for the full-screen experience**
(`components/pwa/OldAppCard.js`, en/hi/bn strings in `messages/*.json` `oldApp`). The rules are
`lib/pwa/oldApp.js` (`tests/unit/oldApp.test.mjs`):

| | |
| --- | --- |
| Marker | When the old address sends an app launch on, it adds `via=old` (`lib/pwa/oldAppMark.js`): the middleware 308 when the query has `source=pwa` or `source=pwa-shortcut`; the silent redirect (`lib/move/client.js` `startMove`) also when the old page runs as the app (standalone inside the old app's own scope, which only the old address can see). Only the old address adds it, so `via=old` means "the old app" **whatever display mode the out-of-scope view reports**. The card removes it from the address bar (`history.replaceState`) once read, so copied links don't carry it. |
| When | Canonical host and one of: `via=old`; or `source=pwa`/`pwa-shortcut` with an empty referrer (or the WebAPK's `android-app://org.chromium.webapk…`, or the old address) while the page is **not** running as an app (no standalone, minimal-ui, fullscreen, window-controls-overlay, `navigator.standalone`). A `?source=pwa` link shared or bookmarked and opened from another app or page has that page's referrer and shows nothing. |
| Remembered | `sessionStorage` `zs-oldapp`: the card stays through client navigations and reloads of that tab. `localStorage` `zs-oldapp-seen` (time): for a day after, any ordinary tab on the device shows the card too, so after **Open in Chrome** (the custom-tab view and Chrome share this origin's storage) the install steps are still there. |
| New app | A page running as an app **with no old-app marker** (no `via=old`, not remembered in the tab) is the new app: `localStorage` `zs-newapp`, also set on `appinstalled`. From then on the card never shows on this device. It is never set in a tab marked as the old app. |
| Close | 44 px close button; hidden for 7 days (`localStorage` `zs-oldapp-dismissed`); focus goes to `<main>`. With storage blocked (a close couldn't be kept) the card doesn't show. |
| Install | If the browser has offered its install prompt (kept by `components/InstallPrompt.js` as `installOffer()`, or arriving later), an **Install the new app** button under the bar. It stays (disabled) while the browser asks; once accepted, focus moves to "The new app is installed. Now remove the old one…" (also announced). **How to switch** (the bar's title is the button; folded, so the bar stays small) unfolds the steps. Android: open the address in Chrome (⋮ > Open in Chrome, since the custom-tab view may never offer the prompt), ⋮ > Install app (or Add to Home screen), then remove the old app (press and hold > Uninstall). iOS: open it in Safari, Share > Add to Home Screen, delete the old icon. Desktop (an app window of the old address redirects too): open it in Chrome or Edge, the install icon in the address bar, then ⋮ > Uninstall in the old app's window. The ⋮ is drawn (named "menu" for screen readers). |
| Data | Before the steps (and before "remove the old one" once installed). With a move record on this device (`zs.move`): "Your moved profiles are already here". Without one (not iOS): "Before you remove the old app, bring its profiles over", a link to the old address's move sheet (`/?move=1`). Installing from Chrome keeps the canonical origin's data, so nothing else moves. |
| Layout | A compact fixed bar above the tab bar (bottom right on desktop), drawn after hydration, so it never moves the page or the LCP and never meets the New Year wish at the top of the home hero. It steps aside (hidden) while it would cover the home or yearly date form (`.hf-bar`, `.hf-toggle`, or any `[data-oa-clear]`), which on short phones is in the first screen, and comes back once that scrolls by. While it is up, `html.has-oa-card` keeps room for it under the page (the footer stays reachable); while it shows, `html.oa-card-shown` lifts the offline pill above it (`--oa-card-h`). Hidden while the update toast shows and on the offline page. |
| Install banner | `InstallPrompt` never shows in an old-app tab (`isOldAppView`), even after the card is closed: the two never show together. |
| Analytics | `track('old_app', 'shown' \| 'install' \| 'dismiss' \| 'bring')`; `shown` once per tab, when it first shows. |

What it can't know (check on a device after each Chrome or iOS release that changes this):

- **Android WebAPK.** Whether the out-of-scope view reports `display-mode: standalone` has not been
  checked on a device (chrome://inspect on the old app's view: `matchMedia('(display-mode:
  standalone)').matches`). The `via=old` marker makes the card independent of it for every launch
  that passes through the old address, which is all of them; only the `?source=pwa` fallback relies
  on the display mode.
- **iOS is best-effort.** A web clip keeps the URL it was saved with: builds from 18 April to
  15 May 2026 had `start_url` `/` (no `source`), and older iOS versions save the page's address
  rather than the manifest's. The clip also has its own storage, apart from Safari's. Without the
  `zs_moved` cookie in the clip, the old page runs there first: with nothing to move, its silent
  redirect sees it running standalone and marks it, so it is detected; with data, it shows the move
  sheet (whose page gives the same install steps). With the cookie (data moved inside the clip) and
  a `/` start URL, the 308 carries no marker and the card doesn't show.
- A real install's first launch always runs standalone with no marker, so it is never taken for
  the old app.

Cost: `components/pwa/OldAppGate.js` (in `LocaleDocument`, every page) is a few storage reads after
hydration; the card itself is a separate chunk loaded only when it shows. Its strings are in the
`oldApp` document namespace (about 0.5 kB gzipped in each page's HTML). `tests/e2e/smoke.cjs`
checks it in en/hi/bn, through a client navigation, a reload and a close, with no query, with a
shared link's referrer, and with an emulated standalone display mode (no card; with `via=old`, the
card), and its layout at 320x568, 360x640, 360x740, 390x844 and 1280x800, with and without an
install prompt: the date form stays uncovered, the footer reachable, the offline pill above it.

## Which host is canonical

`lib/move/host.js`:

- `CANONICAL_ORIGIN` is `NEXT_PUBLIC_MOVE_CANONICAL` if set, else the origin of `siteUrl`
  (`NEXT_PUBLIC_SITE_URL`, falling back to `DEFAULT_SITE_URL`). In production only
  `NEXT_PUBLIC_SITE_URL=https://zodiac.anupammondal.in` matters.
- The move is **off** unless `CANONICAL_ORIGIN` is known and differs from `LEGACY_ORIGIN`
  (`hostCheck`, `MOVE_ACTIVE`): then every host counts as canonical, nothing redirects and no sheet
  shows. That is what happens if `NEXT_PUBLIC_SITE_URL` is unset, because `siteUrl` then falls back
  to the old address (`DEFAULT_SITE_URL`); without this guard the new domain would be treated as
  an old address and sent back to `zodiac-ruddy.vercel.app`. Production has it set (the live
  canonical tag is `https://zodiac.anupammondal.in`); a local build without it never moves anyone.
- Local hosts (`localhost`, `127.0.0.1`, `[::1]`, `*.localhost`) always count as canonical, so
  `next dev`, `next start`, `npm run test:e2e` and Lighthouse never see the sheet. So does every
  host of a Vercel **preview** build (`NEXT_PUBLIC_VERCEL_ENV=preview`).
- `LEGACY_ORIGIN` (the old address, for links back) is `NEXT_PUBLIC_MOVE_LEGACY` if set, else
  `https://zodiac-ruddy.vercel.app`.
- `NEXT_PUBLIC_MOVE_CANONICAL` / `NEXT_PUBLIC_MOVE_LEGACY` exist only for the two-hostname test
  below; leave them unset in Vercel. They are inlined at build time (client and middleware).

## Where device data lives

| Store | Key / name | Moves? |
| --- | --- | --- |
| localStorage | `zodiacsign.wellness`: profiles and family members, ritual logs (streaks are computed from them), plans, past plans, removals, seen badges, Today's reminder times, quiet hours and pause, family-sharing credentials, invite code | **Yes** |
| localStorage | `zs.mySign` (saved sign) | **Yes** |
| localStorage | `zs.push.sign` (sign reminder record) | **Yes, as pending**: written only once the reminder is turned on again here |
| localStorage | `zs.kundli` (last chart), `zs.place` (Panchang place) | **Yes** |
| localStorage | `zs.push.ask` (reminder soft ask), `zs.push.opens` (open times for the timing hint), `zs.push.hint` | **Yes** (they don't make the sheet appear on their own) |
| localStorage | `zs.analytics` (opt-out), `zs.a.first` (first-visit day) | **Yes** (an opt-out anywhere stays off; the earlier first day wins) |
| localStorage | `zodiacsign.account` (who was signed in, sync version) | No: the session cookie belongs to the old host, so the person signs in again here; the phone's data then merges into the account as on any first sign-in |
| localStorage | `zodiacsign.backupNudge`, `pwa-visits`, `pwa-dismissed`, `zs-warm-checked`, `zs.a.day`, `zs.push.seen`, `zs-oldapp-dismissed`, `zs-oldapp-seen`, `zs-newapp` | No: device nudges and caches that should start fresh here (the install banner especially) |
| sessionStorage | `zs-err`, `zs-chunk-reload`, `zs-sw-updated`, `zs-sw-reload`, `pwa-visits`, `pwa-banner-counted`, `zs-move-later`, `zs-oldapp`, `zs-oldapp-counted` | No: per tab |
| Cache Storage | `zs-app`: `/__zs/moved.json` (written on the old address by the move, read by its service worker), `/__zs/status.json` (notification lines, rebuilt from the data by `StatusSync` on every page), `/__zs/ops.json` ("Done" taps from notifications, applied by `StatusSync` when the old page opens, so they are in the logs before the move), `/__zs/pings.json` (notification tap counts waiting to be sent) | No |
| Cache Storage | `pages`, `pages-rsc`, `start-url`, Workbox precache and runtime caches | No: rebuilt by the new service worker |
| IndexedDB | none used by the app | |
| Push subscription | one per origin, held by the browser's push service and in Neon `push_subscriptions` | Re-made here by **Turn reminders back on** (below) |
| Cookies | `NEXT_LOCALE`, NextAuth session | No: the move page's path sets the language; sign in again |

## The packed data

`lib/move/data.js` (unit-tested in `tests/unit/move.test.mjs`).

```
{ v: 1, at: <ms>, from: "<old host>",
  s: { w, mySign, signPush, kundli, place, ask, opens, hint, analyticsOff, first },
  push?: { on: true|false, endpoint?: "https://…" } }
```

- Every store is cleaned field by field on the way out and again on the way in (`cleanDevice`):
  known fields only, types and lengths checked, profiles through `cleanMembers`
  (`lib/wellness/sync.js`), at most 8 profiles, dates, times, sign slugs and ids by pattern.
- `validatePayload` is strict at the top: wrong `v`, or any unknown key at the top or in `s`,
  rejects the whole thing.
- The `#d=` value is `g` + base64url(gzip(JSON)) where `CompressionStream` exists, else
  `j` + base64url(JSON). At most 1,000,000 characters; at most 4 MB once decompressed (read as
  a stream and stopped past the cap). A real phone's data is a few kB.
- `&s=1` after it means the person tapped Sign in on the old address.
- The data travels **only in the URL fragment**, which browsers never send to a server, and the
  move page removes it from the address bar and history before doing anything else. Nothing is
  stored server-side and no third party is involved.
- `push.endpoint` is the old origin's push endpoint (already stored in our own database); it is
  used only to delete that subscription once the new one is saved. (The delete route needs only
  the endpoint, so a crafted link gains nothing by naming one; and it is used only after the person
  confirmed the move and turned reminders on here.)
- `from` (the old host) is kept for the payload's shape but never shown: the page always names
  the real old address (`LEGACY_ORIGIN`), so a crafted link can't put its own words on the page.
- The family link (`w.family`: id and key) and the invite code (`w.referral`) travel but are
  **never taken** from the link. The invite code stays this phone's own; the family link is only
  offered through the family's invite page (above). Otherwise a crafted link could make this phone
  join an attacker's family and upload its profiles to it.

## Merging into data already on the canonical address

`mergeDevice(local, incoming)` never silently overwrites:

- Profiles and family members are kept from both sides, one per id; when both have the same id
  the more recently edited copy wins (`mergeShared`, the same merge family sync uses). Ritual
  ticks merge per task by time, plans and removals as in family sync, badges are unioned.
- The active profile here stays active.
- A setting held on both sides (saved sign, kundli, place, timing hint, reminder times, quiet
  hours) takes the moved side only when its latest dated activity (profile edit, tick, plan change
  or removal) is newer than this phone's. When the moved side has none, or neither has any, this
  phone's own choice stays (picking a sign or reminder times leaves no date, so a stale old value
  must not beat a choice made here). A setting held on one side only is taken from it. The page
  lists a setting as moved only when it was taken, and says when settings here were kept.
- The family link and the invite code are never taken (see "The packed data"); a family link
  already here is never replaced (the move page says so).
- Importing the same data twice changes nothing, so reloading the move page is harmless.
- The result is saved through the store (`actions.adopt`), so open screens update at once, and
  a record `zs.move` keeps the summary and what is pending.

## Reminders and the old subscription

Notification permission and push subscriptions belong to an origin, so they can't move.
**Turn reminders back on** (`restoreReminders` in `lib/move/client.js`) asks for permission
here, then posts the moved reminder times, quiet hours and sign to `POST /api/push/subscribe`
exactly as Today or the sign panel would, and writes the sign reminder record.

Only after that subscription is saved, it deletes the old origin's subscription with the same
`DELETE /api/push/subscribe` route the Reminders card uses, so reminders never stop and never
arrive twice. If that delete fails (offline, 429, 5xx), the record keeps the old endpoint
(`zs.move` `pending.push`, `oldStopped: false`), the page says the old address hasn't stopped yet,
and `lib/move/stopOld.js` tries again: on the move page, and from `StatusSync` on any page (loaded
only while one is pending; at most once every 10 minutes) until it goes through. This call is made from the canonical address with the old endpoint carried in the
fragment, not from a page on the old origin: after the move the old origin's pages redirect,
an iframe of the old origin would get partitioned storage (no access to its service worker), and
bouncing through it would break the flow. The browser-side subscription on the old origin is left
in place but the server no longer sends to it.

If the person doesn't turn reminders on again, nothing changes on the old address: its
subscription, its service worker and the cron keep working, and a tap on one of its notifications
opens an old-address page, which redirects here.

A **Done ✓** tap on an old-address notification would normally be queued in the old origin's
Cache Storage and applied by `StatusSync` on an old-address page, which no longer opens after the
move. So the move also writes `/__zs/moved.json` (`{ to: <canonical origin> }`) into the old
origin's `zs-app` cache (`markMoved`), and the old service worker (`worker/index.js` `doneUrl`)
then opens `https://<canonical>/<locale>/today#zs-done=<task>.<profile id>.<day>` instead.
`StatusSync` there removes the fragment and ticks the task only if it is a check task, the profile
is on this phone, and the day is today or yesterday.

## Tests

- `npm test`: `tests/unit/move.test.mjs` (pack/unpack round trips with and without gzip,
  strict validation, size caps including a decompression bomb, merge rules, credentials never
  taken from a link, undated old settings never beating local ones, canonical host and the
  "off when canonical is the old address" guard) and `tests/unit/crawler.test.mjs`.
- Two-hostname browser test (scratch, not in the repo): build with
  `NEXT_PUBLIC_MOVE_CANONICAL=http://new.test:4201 NEXT_PUBLIC_MOVE_LEGACY=http://old.test:4201`,
  run `NEXTAUTH_URL=http://new.test:4201 AUTH_TEST_LOGIN=1 ACCOUNT_STORE=memory next start -p 4201`
  and drive Chromium with `--host-resolver-rules="MAP old.test 127.0.0.1, MAP new.test 127.0.0.1"`.
  It covers the sheet and the move, the silent redirect, the 308s and the paths that are never
  redirected, sign-in on the old host, test-credentials sign-in on the new host, the callback
  error, a broken fragment, noindex and the sitemap, and re-subscribing reminders (with a stubbed
  push manager: `http://*.test` isn't a secure context in headless Chromium).

## Nothing to deploy beyond the code

No database migration, no new environment variable in production, no Vercel setting.
