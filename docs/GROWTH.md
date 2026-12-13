# Growth: invites, WhatsApp channel and privacy-first analytics

Sprint 1 (Dec 2026) added the pieces that bring people back and bring friends in,
and the counters that tell us whether they work. None of them uses accounts,
cookies or personal data.

## Weekly recap and streak milestones

- **Weekly recap** (`weekRecap()` in `lib/wellness/engine.js`): active days, perfect days,
  totals and XP for a Monday–Sunday week. Shown on Awards (`/achievements#week`) with a
  7-bar chart, a comparison with the week before and a share card (story format draws the bars).
- **When people see it:** a Sunday 19:00 push (`recap`, weekly) and a banner on Today from
  Sunday 17:00 to Wednesday until the recap is opened.
- **Streak milestones** at 7, 30, 100 and 365 days (`STREAK_MILESTONES`) get their own
  celebration and a "N-day streak" share card. New badges: `streak_100`, `streak_365`.

## Invite links and Ambassador badges

- Each device gets a random 8-character code (`lib/wellness/referral.js`). Every share link
  the app makes carries `?ref=CODE`: the share bar on content pages (for people who use the
  app), share cards, and the "Invite friends" card on Awards.
- A **new** device (no profiles yet) that opens such a link posts the code and a random device
  id to `POST /api/referral/join`. The server stores the code, a SHA-256 hash of the device id
  and the time (`referral_joins`); a device counts once, for its first referrer. Existing
  users and your own code never count. The `ref` parameter is removed from the address bar.
- The inviting device asks `GET /api/referral/CODE` (at most every 3 hours) and earns
  `ambassador_1`, `ambassador_3` and `ambassador_10` badges (owner profile only).

## WhatsApp channel

1. Create a WhatsApp Channel (WhatsApp → Updates → Channels → + → Create channel). Suggested
   name "ZodiacSign Daily Horoscope"; one per language if you want separate audiences.
2. Copy its invite link (`https://whatsapp.com/channel/...`) and set it on Vercel:
   `NEXT_PUBLIC_WHATSAPP_CHANNEL_URL` (and optionally `..._HI`, `..._BN`). Redeploy.
   A "Follow on WhatsApp" card then appears on the horoscope page and a button on Today.
3. Each morning, open `https://<domain>/api/daily-post?lang=en` (or `hi`, `bn`), copy the
   text and post it in the channel. Links carry `?source=wa`, so channel visits show up in
   the counters below. (Posting can be automated later with the WhatsApp Business API.)

## Privacy-first analytics

- The app sends small batches of `[event, bucket]` pairs to `POST /api/e`
  (`lib/analytics.js`). The server keeps **daily totals only** in `daily_counts`
  (day, event, locale, bucket, n): no user ids, cookies or IP addresses.
- Off when the browser sends Do Not Track or Global Privacy Control, and switchable on
  Family → Your data. Queued counts are flushed on page hide so none are lost.
- Events (allow-list in `lib/growth/server.js`): `active` (bucket = days since first use:
  `d0`, `d1`, `d2-6`, `d7-29`, `d30`, for retention), `active_app` (opened as installed app),
  `source` (from `?source=`: `pwa`, `push-water`, `wa`, ...), `install`, `member_add`,
  `plan_start`, `push_on`, `push_off`, `quiet_on`, `pause`, `family_create`, `family_join`,
  `card_open`, `card_share`, `card_download`, `recap_open`, `ref_share` (bucket = channel),
  `ref_join`, `wa_follow`.

### Reading the numbers

`GET /api/stats?days=30` with `Authorization: Bearer <CRON_SECRET>` returns the rows and
invite totals. Or query Neon directly, for example daily actives and day-7 retention:

```sql
-- Daily active devices by language
SELECT day, locale, sum(n) AS actives FROM daily_counts WHERE event = 'active' GROUP BY 1, 2 ORDER BY 1 DESC;
-- Rough "still here after a week": actives in d7-29 + d30 vs new (d0) a week earlier
SELECT day, sum(n) FILTER (WHERE bucket IN ('d7-29', 'd30')) AS returning, sum(n) FILTER (WHERE bucket = 'd0') AS new
FROM daily_counts WHERE event = 'active' GROUP BY 1 ORDER BY 1 DESC;
-- Which share channels people use
SELECT bucket, sum(n) FROM daily_counts WHERE event = 'ref_share' GROUP BY 1 ORDER BY 2 DESC;
```
