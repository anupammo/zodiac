# ZodiacSign: product plan, strategy and checklist

_Last updated: 31 December 2026. Owner: product. Live app: https://zodiac.anupammondal.in (the old address, zodiac-ruddy.vercel.app, moves visitors there: docs/MOVE.md)_

The launch dates, task status and owners are mirrored in the shared launch checklist page.
This file is the long-range plan behind it.

---

## 1. Vision and goal

**Vision:** the daily astrology companion that Indian families use together, in their own language.

**Goal:** 10 lakh (1 million) daily active users, then an astrology and spiritual products store.

**North Star metric:** _weekly active families_: households where at least one person opens the app on 3 or more days a week.
It rewards what makes us different (family, habit, daily ritual) rather than one-off horoscope reads.

| Stage | Daily active users | Weekly active families | When (target) |
|---|---|---|---|
| Soft launch | 100 | 30 | Jan 2027 |
| Public launch | 5,000 | 1,500 | Mar 2027 |
| Product–market fit | 50,000 | 15,000 | Jun 2027 |
| Scale | 2,00,000 | 60,000 | Dec 2027 |
| Goal | 10,00,000 | 3,00,000 | 2028 |

These are planning targets, to be reset after the first 30 days of real data.

---

## 2. Who it is for

1. **Family organiser (primary):** 28–50, usually the person who checks Panchang, plans pujas and fasts and keeps track of everyone's birthdays. Wants guidance for the whole family in one place.
2. **Young self-explorer:** 18–30, follows sun and moon signs, compatibility and numerology, and shares cards with friends.
3. **Elder of the house:** 55+, reads in Hindi or Bengali and cares about tithi, Rahu Kaal, fasting days and festivals. Often the reason the family installs the app.

Languages: English, Hindi and Bengali now; then Marathi, Gujarati, Tamil, Telugu and Kannada, chosen by where users come from.

---

## 3. Where we win (positioning)

**One line:** _"Daily Vedic guidance for your whole family: free, private and in your language."_

Big astrology apps mostly earn from paid consultations, and Western apps focus on one person's chart.
Our edge comes from things they are not built for:

| Edge | What it means for users | Status |
|---|---|---|
| Family first | Profiles for up to 8 people, a family harmony matrix, guidance for each person | Live |
| Daily ritual loop | Checklist (horoscope, Panchang, colour, do's, mantra, intention, mood) with streaks, levels and badges | Live |
| Real astronomy | Positions computed on the phone (arc-second accuracy), Lahiri ayanamsa, local sunrise | Live |
| Privacy | Works without an account; the family link is end-to-end encrypted; no ads that track people | Live |
| Free core | All daily guidance free, with no paywalled horoscopes | Live |
| Native languages | Full app, notifications and share cards in Hindi and Bengali, with native digits | Live |
| Fast and light | Installable app, works offline, fast on low-cost phones | Live (Lighthouse mobile 92–99 on public pages, 31 Dec) |
| Shareable | WhatsApp-ready guidance, cards and invite links | Live |

**What we don't do:** fear-based predictions, paid "dosha removal", dark patterns or selling data.
Trust is the product.

---

## 4. Growth strategy

### 4.1 Growth loops

1. **Family loop:** a user adds family members and shares the family link or daily guidance on WhatsApp; relatives install the app to see their own guidance.
2. **Share-card loop:** streak, milestone, compatibility and weekly-recap cards are shared on WhatsApp, Instagram and Status; each card links back to the app with an invite code.
3. **Sky-event loop:** retrogrades, eclipses, Sankranti, Purnima and Amavasya trigger a push, an explainer page and a ready-to-share post. People search for these days, and the pages bring new users in from search.
4. **Search loop:** sign pages, compatibility pairs, the daily Panchang for each city and the eclipse pages, in three languages with structured data.

### 4.2 Channels, in order

1. WhatsApp: a channel per language, the daily post and family groups (cheapest and closest to how users share).
2. Google search: Panchang, horoscope, compatibility and festival pages.
3. Short video: Instagram Reels, YouTube Shorts, Moj and ShareChat (a 30-second daily guidance video in each language).
4. Creators: Hindi and Bengali astrology and devotional creators, given free tools and invite codes (no paid claims).
5. Google Play (and later the App Store): store search for "panchang", "rashifal" and "kundli".
6. Paid ads: only after day-7 retention is above 20%, and only around big sky events and festivals.

### 4.3 Calendar hooks for the first six months

| Date (2027) | Moment | Action |
|---|---|---|
| 14–15 Jan | Makar Sankranti | Public launch, Sankranti Panchang card |
| 9 Feb | Mercury retrograde | Sky-alert push and explainer |
| 20–21 Feb | Lunar eclipse | Visibility page and post |
| Feb–Mar | Mahashivratri, Holi | Festival guides, colour of the day |
| Mar–Apr | Navratri, Ram Navami, the new year in many states | 9-day ritual plan, regional new-year cards |
| Apr–May | Akshaya Tritiya | Store pilot: auspicious-day products (see section 6) |

---

## 5. Retention strategy

Targets: **day 1 ≥ 40%, day 7 ≥ 20%, day 30 ≥ 10%, notification opt-in ≥ 35%.**

- A useful first minute: the first screen gives today's guidance after only a date of birth, before any other setup.
- Daily reasons to return: the morning push with the day's colour, number and caution, the evening mood check-in and the mantra reminder.
- Weekly rhythm: the Monday week ahead, the Sunday recap card and streak freezes, so one missed day doesn't break the habit.
- Progress: levels, badges and sadhana plans (21-day mantra and fasting plans).
- Family pull: each person's day, the family harmony matrix and nudges between relatives.
- Personal learning: mood insights by Moon phase after 7 logs, which become more personal over time.
- Respect: quiet hours, pausing reminders and no push spam; at most 3 pushes a day by default.

---

## 6. Business model (after product–market fit)

Order matters: first habit, then trust, then revenue.

1. **Free forever:** daily guidance, Panchang, Kundli basics, compatibility and family profiles.
2. **ZodiacSign Plus** (optional subscription, later): an AI coach in three languages, a detailed yearly report, unlimited family members, a PDF Kundli and ad-free festival content.
3. **Store (main revenue goal):** gemstones and metals matching each person's remedies (with certificates), rudraksha, puja kits for festivals and books.
   - Start with curated partners; we handle content and recommendations, partners handle stock and shipping.
   - Recommendations come from the person's own remedies (planet, gem, metal and day already computed).
   - Clear rule: gems are optional and always shown with a caution and certification; no fear selling.
4. **Consultations** (maybe later): verified astrologers by appointment, clearly labelled and never pushed.

---

## 7. Product roadmap

| Quarter | Theme | Main items |
|---|---|---|
| Dec 2026 – Jan 2027 | Launch | Domain, WhatsApp channel, accounts with Google sign-in, soft launch, public launch on Sankranti |
| Feb – Mar 2027 | Retention | AI coach (three languages), festival plans, Android app on Google Play, two more languages |
| Apr – Jun 2027 | Growth | Creator programme, city Panchang pages, desktop app (Windows, Linux via the installable web app), store pilot |
| Jul – Sep 2027 | Monetise | Full store, Plus subscription, iOS app on the App Store |
| Oct – Dec 2027 | Scale | Diwali and wedding season, more languages, family invites by account, astrologer marketplace (if wanted) |

Apps: one codebase. The installable web app is wrapped for Google Play (Trusted Web Activity, ready) and the App Store (wrapper, later); Windows and Linux use desktop install from the browser, or a store wrapper later.

---

## 8. Measurement

Privacy-first counts are already live (no cookies, no personal data). Track every week:

| Area | Metric | Target |
|---|---|---|
| North Star | Weekly active families | Grows 10% week over week in the first 3 months |
| Activation | Visitors who add a date of birth | ≥ 50% |
| Activation | Users who add 2 or more family members | ≥ 30% |
| Retention | Day 1, day 7 and day 30 | 40% / 20% / 10% |
| Habit | Average checklist items per active day | ≥ 4 of 7 |
| Notifications | Opt-in rate; open rate of the morning push | ≥ 35%; ≥ 8% |
| Virality | Shares per weekly active user; joins per invite | ≥ 0.5; ≥ 0.2 |
| Quality | Lighthouse mobile performance; server errors | ≥ 90; < 0.5% |
| Trust | Feedback rating; complaints about accuracy | ≥ 4.3 / 5; trending down |

Review these every Monday; choose one metric to improve each week.

---

## 9. Risks and how we handle them

| Risk | Mitigation |
|---|---|
| Accuracy doubts (Panchang, timings) | Almanac cross-check before launch (p7); clear method notes; a feedback link on every result |
| Translation quality | Native-speaker review (p6); fix reported phrases within a week |
| Notification fatigue | Default maximum of 3 a day, quiet hours, easy pause; watch opt-outs |
| Privacy and legal (DPDP Act, GDPR) | Data minimisation, export and delete, legal review (p9), consent for accounts |
| Fear or harm from predictions | Positive framing, no "doom" language, gem cautions, no medical claims |
| Platform dependence (WhatsApp, Google) | Own channels too: push, installable app, email (with accounts) |
| Cost at scale | Calculations run on the phone; the server stores little; the push cron lets the free Neon database sleep between reminders (docs/PUSH.md "Sleep gate"); the free plan lasts to about 500 subscribers, then Neon's paid plan; watch Vercel and Neon usage monthly |
| Competitors copying features | Speed of iteration, the family focus and trust; keep the core free |

---

## 10. Quality standards: UI/UX and system design

These are the rules every release must meet. Each standard has a check, so "professional" is measurable rather than a feeling.

### 10.1 UI and visual design

| Standard | Rule | How it is checked | Status (17 Dec) |
|---|---|---|---|
| Design system | One set of colour, type, spacing and radius tokens in `app/globals.css`; no one-off colours in components | Code review | Mostly; some older pages use inline styles |
| Typography | Cinzel for headings, Nunito for text, Noto Sans Devanagari and Bengali for Hindi and Bengali; body text ≥ 16 px on phones | Visual check in all three languages | Done |
| Colour contrast | WCAG 2.2 AA: 4.5:1 for text, 3:1 for large text and icons | Lighthouse and axe on every page | 100 on audited pages after the 17 Dec fix |
| Layout | Mobile first, from 320 px wide; no horizontal scroll; respects safe areas (notches) | Playwright at iPhone SE, Pixel 7 and desktop sizes | Done |
| Dialogs and sheets | Centred, keyboard-trappable native `<dialog>`, close on Esc, never under system bars | Dialog test | Done (fixed 14 Dec) |
| Motion | Short (≤ 600 ms), purposeful; switched off with "reduce motion" | CSS review | Done |
| Icons | Font Awesome plus 3D icons; every icon is either decorative (hidden) or labelled | Accessibility audit | Done |
| Empty, loading and error states | Every screen has all three, written in plain words in each language | UI test and review | Mostly; review in the native-speaker pass |

### 10.2 UX

| Standard | Rule |
|---|---|
| Value in the first minute | Date of birth gives today's guidance at once; everything else is optional |
| One main action per screen | Today: tick the rituals. Family: add or view a person. Panchang: read the day |
| Plain language | Short sentences, no jargon without a one-line explanation, positive framing, no fear |
| Forgiving | Undo for ticks; confirm before deleting a person; nothing is lost offline |
| Respectful notifications | At most 3 a day by default, quiet hours, one-tap pause, a reason in each push |
| Same experience in every language | Translations reviewed by native speakers; numbers and dates in local format |
| Accessible | Works with a screen reader (TalkBack, VoiceOver), keyboard and 200% text zoom |
| Feedback everywhere | Feedback link on About, Privacy, Terms, the footer and the weekly recap; reply within 48 hours |

### 10.3 System design

| Area | Standard | Status |
|---|---|---|
| Architecture | Local-first: calculations and personal data live on the phone; the server stores the least possible | Done |
| Performance | Lighthouse mobile ≥ 90; JS per route ≤ 200 kB; heavy maths in a Web Worker; CSS trimmed and inlined | Done: 95–99 on Home, Today, Family and sign pages (31 Dec); JS per route ≤ 191 kB |
| Offline | Service worker caches the app shell and pages; offline page in each language | Done |
| Security | HTTPS and HSTS; rate limits on every write endpoint; input validation; no secrets in code; encrypted family sync | Done |
| Privacy | No tracking cookies; aggregate counts only; accounts optional, with export and delete | Done |
| Reliability | Health endpoint; Neon backup branch; rollback by promoting the previous Vercel deployment | Done; rollback drill open (p13) |
| Observability | Error alerts on server errors; weekly review of push delivery and costs | Open (p13) |
| Data | Versioned on-device store with migrations; database changes as numbered SQL files, tried on a Neon branch first | Done |
| Releases | Work on `v2`, preview deploy, tests and Lighthouse, then fast-forward `main` (production) | Done |
| Testing | Unit tests for astronomy, cosmic and ritual engines; browser tests for key journeys; accessibility audit | Done; CI runs by hand while GitHub Actions is paused for billing (§10.6) |
| Scale | Static and cached pages; stateless API; database pooled; usage checked monthly | Done; load-tested to 100 000 push subscribers (tests/load/README.md) |

### 10.4 Quality checklist (each release)
- [ ] Unit tests pass (astronomy, cosmic, ritual, schedule, sync)
- [ ] Browser tests pass (Today, Family, dialogs, push settings) in en, hi and bn
- [ ] Lighthouse mobile on Home, Today, Panchang, Kundli, Eclipse, Family: Performance ≥ 90 (target), Accessibility 100, Best Practices 100, SEO ≥ 90 on public pages
- [ ] No console errors; no layout shift on load
- [ ] Checked on a real Android phone and an iPhone
- [ ] Preview deploy reviewed before merging to `main`
- [ ] After release: health check shows the new version; errors watched for an hour

### 10.5 Quality backlog
- [x] Move the remaining inline styles into design tokens and classes: Claude
- [x] Automated checks (GitHub Actions: tests, build, smoke test, Lighthouse CI): Claude. Run by hand only while Actions is paused for billing (§10.6)
- [ ] Error alerts (Vercel or Sentry) and a rollback drill (p13): You, with Claude's help
- [ ] Screen-reader pass with TalkBack and VoiceOver: Reviewer
- [x] Load test of the push sender and APIs before paid ads (100 000 subscribers: the morning rush goes out in one tick): Claude
- [x] Stay inside Neon's free compute hours: the 5-minute push tick no longer wakes the database when nothing is due (was awake ~441 h in December, cut off 30–31 Dec; now ~25–50 h a month at 1–10 subscribers): Claude
- [x] Reach Lighthouse 90 on mobile (fonts and JS on first paint): Claude
- [x] No errors where service workers are blocked (private modes, embedded browsers): Claude
- [x] Home hero button clear of the tab bar on small phones (iPhone SE, 320×568): Claude

### 10.6 Automated checks

GitHub Actions (`.github/workflows/ci.yml`) is set to run by hand only (Actions tab → CI → Run workflow) while Actions is paused on the GitHub account for billing. Once billing is sorted, put back the `push` (main, v2) and `pull_request` triggers in the file so it runs on every push and pull request again. A newer push to the same branch cancels the older run. It needs no secrets.

| Job | What it checks | Fails the run when |
|---|---|---|
| Unit tests | `npm test`: lucky kit, matches, day/month/year composers, sign texts, push payloads (golden file) and the worker's payload parsing, in en, hi and bn | any test fails |
| Build | `next build` with `ACCOUNT_STORE=memory` and the public VAPID key | the build fails |
| Smoke test | `npm run test:e2e`: 8 key pages in en, hi and bn answer 200 with a heading, no console errors and no failed requests, also with service workers blocked; unknown pages answer 404; every page in en, hi and bn has all its messages | any check fails |
| Lighthouse CI | Mobile Lighthouse, 3 runs each on `/`, `/signs/leo`, `/horoscope` and `/hi` (`lighthouserc.json`) | Accessibility or Best Practices below 95. Performance below 85 and SEO below 90 only warn, because CI machines vary |

The Lighthouse reports are kept as the `lighthouse-reports` artifact of each run for 14 days. They are never uploaded to a public server.

Run the same checks locally:

```
npm test                      # unit tests (node --test, no extra packages)
npm run build
npm run test:e2e              # needs playwright: npm i --no-save playwright && npx playwright install chromium
npx -y @lhci/cli@0.18.0 autorun
```

Tests live in `tests/`: `tests/unit/*.test.mjs`, their fixtures in `tests/fixtures/`, and `tests/alias.mjs`, which maps `@/` to the repository root as `jsconfig.json` does. When a change to texts or payloads is intended, update the matching fixture in the same commit.

---

## 11. Master checklist

`[x]` done · `[ ]` open. Owner: **You**, **Claude** or **Reviewer**.

### Already built
- [x] Three languages (en/hi/bn) on every page: Claude
- [x] Installable app (PWA) with offline mode: Claude
- [x] SEO: structured data, sitemap with hreflang: Claude
- [x] Astrology daily ritual checklist, streaks, levels, badges, sadhana plans: Claude
- [x] Push reminders (morning, mantra, evening, week, recap, sky) with quiet hours: Claude
- [x] End-to-end encrypted family link: Claude
- [x] Panchang, Kundli, compatibility, sky alerts, eclipse page: Claude
- [x] Daily, weekly and monthly guidance, remedies, family harmony matrix, WhatsApp sharing: Claude
- [x] Feedback form, rate limits, database backup, health check: Claude
- [x] Dialog layout fix, Web Worker, CSS trimmed (Lighthouse 74–80): Claude
- [x] Contrast and markup fixes: accessibility 100 on audited pages: Claude

### Before soft launch (by 24 Dec 2026)
- [x] Production deploys from `main`: Claude
- [ ] Create WhatsApp channel(s) and send the links (due 17 Dec): You
- [x] Choose the brand name and buy the domain: zodiac.anupammondal.in: You
- [ ] Test on real phones: install, push, family invite (due 18 Dec): You
- [x] Move the site to the new domain: Claude
- [x] Move visitors and their data from the old address to the new domain; Google sign-in finishes there (docs/MOVE.md): Claude
- [ ] Support email address (due 19 Dec): You
- [x] Speed: Lighthouse 90 on mobile (95–99 on Home, Today, Family and sign pages): Claude
- [ ] Hindi and Bengali native-speaker review (due 22 Dec): Reviewer
- [ ] Panchang almanac cross-check (due 22 Dec): Reviewer
- [ ] Legal review of Privacy and Terms (due 23 Dec): Reviewer
- [ ] Error alerts and rollback drill (due 24 Dec): You
- [ ] ~~Health review of daily goals~~: no longer needed (health features removed)

### Accounts (Google sign-in), Dec 2026 – Jan 2027
- [x] Decide who can read stored data: server-readable (option A), chosen 17 Dec
- [x] Create the Google OAuth client and add its keys in Vercel: You
- [x] Auth (NextAuth, JWT sessions) and tables (migration 006), tested on a Neon test branch: Claude
- [x] Sign-in button, account menu, Account page in three languages: Claude
- [x] First sign-in upload, merge and background sync; conflict-safe versions: Claude
- [x] Push subscriptions linked to the account: Claude
- [x] Export data, delete account, sign out everywhere: Claude
- [x] Privacy and Terms updated for accounts: Claude (Reviewer still to check, p9)
- [x] End-to-end test (two devices, account switch, 401/403/409, delete): Claude
- [ ] Two real phones with real Google sign-in, then release: Claude and You
- [x] Monthly job: email, then delete accounts unused for 3 years (as the privacy policy says), report-only until enforced (docs/ACCOUNTS.md): Claude
- [x] Monthly schedule: the 5-minute push cron starts the job once a month (no second Neon function or secret copy; docs/ACCOUNTS.md "Schedule"): Claude
- [ ] Apply migration 010, decide on a mail path you run yourself (no third-party email service: user data stays private; see docs/ACCOUNTS.md "Notice sender"), then set `ACCOUNT_RETENTION_MODE=enforce`: You

### Soft launch (28 Dec 2026 – 14 Jan 2027)
- [ ] Invite 50–100 friends and family through the app's invite links: You
- [x] Feedback form: Claude
- [ ] Verify Google Search Console and Bing, submit the sitemap: You
- [ ] Read the numbers daily: Claude
- [ ] Fix the top ten feedback issues: Claude
- [ ] Launch content: 12 sign posts, Sankranti card, 3 short videos: You
- [x] Makar Sankranti explainer page in en, hi and bn (/sky/makar-sankranti-january-2027): Claude
- [x] Ready-to-paste Sankranti and Mercury retrograde posts in en, hi and bn (docs/SOCIAL_POSTS.md): Claude
- [ ] Sankranti post on every platform, 12–13 Jan (texts and times in docs/SOCIAL_POSTS.md): You

### Launch week (from 15 Jan 2027)
- [ ] Start the daily WhatsApp post: You
- [ ] Launch-day watch (errors, pushes, new users): Claude
- [ ] Reach out to ten creators: You

### First 30 days (to 14 Feb 2027)
- [ ] Set retention targets from real data: You
- [x] Mercury retrograde explainer page in en, hi and bn (/sky/mercury-retrograde-february-2027): Claude
- [ ] Mercury retrograde explainer post (9 Feb; texts and times in docs/SOCIAL_POSTS.md): You
- [x] Lunar eclipse explainer page in en, hi and bn (/sky/lunar-eclipse-february-2027): Claude
- [ ] AI coach in three languages (choose the AI provider and approve the cost): Claude, after your choice
- [ ] Android app on Google Play (needs the domain and a Play Console account): Claude

### Growth (Feb – Jun 2027)
- [ ] Two more languages, chosen from user data: Claude
- [ ] Creator programme with invite codes: You
- [ ] City Panchang pages for the top 50 cities: Claude
- [ ] Festival ritual plans (Navratri, Shivratri, Ekadashi): Claude
- [ ] Desktop install guide for Windows and Linux: Claude
- [ ] Lighthouse 90+ kept on every release: Claude

### Monetisation (Apr – Sep 2027)
- [ ] Choose store partners (certified gems, rudraksha, puja kits): You
- [ ] Store pilot for Akshaya Tritiya, recommendations from each person's remedies: Claude
- [ ] Plus subscription: pricing and payments (Razorpay or similar): You, then Claude
- [ ] iOS app on the App Store (Apple developer account): You, then Claude

### Every week
- [ ] Monday metrics review; choose one metric to move: You and Claude
- [ ] Read the feedback; fix the top issues: Claude
- [ ] Plan the sky events and festivals for the next two weeks: You
- [ ] Check errors, push delivery and costs: Claude
