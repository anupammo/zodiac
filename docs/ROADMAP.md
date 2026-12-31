# Zodiac Platform: Product Plan & Launch Strategy

*Started 20 Nov 2026 · Rewritten 10 Dec 2026 for the family wellness direction. Living document: update it at the end of every phase.*

---

## 1. The goal

Build the **daily ritual app for Indian families**, in their own language. It combines two habits people already have:

1. **Checking the stars:** daily horoscope, sign profiles, compatibility, and later kundli and panchang.
2. **Looking after the family:** a daily checklist for every family member (water, movement, sleep, fruit and veg, calm, screen-free time) with age-appropriate goals, step-by-step plans, streaks, XP and badges.

Astrology is the **hook** that brings people back every morning. The family checklist is the **habit** that brings them back several more times a day. The rewards turn healthy actions into a game the whole family plays together.

**North-star metric:** daily active users who complete at least 3 checklist tasks ("active families"). **Target:** 10 lakh DAU, then the e-commerce store.

**One codebase, every platform:** a Next.js PWA today, wrapped for Android, iOS, Windows, macOS and Linux.

---

## 2. Where we compete

| Group | Examples | What they do well | Where they leave a gap |
|---|---|---|---|
| Western astrology apps | Co–Star, The Pattern, CHANI, Sanctuary, Nebula | Beautiful, personal, strong daily notification habit | English-first, built for individuals, no Vedic depth, no family or health angle |
| Indian astrology platforms | AstroSage, Astrotalk, GaneshaSpeaks | Vedic depth, Indian languages, huge reach | Cluttered, ad-heavy or paid-consultation-led; little everyday value between consultations |
| Fitness and habit apps | Apple Fitness/Health, Google Fit, HealthifyMe, Cult.fit, Habitica, Finch | Rings, streaks, gamification, tracking | Individual-first, often need a wearable or subscription; no cultural hook; not built around a joint family |

**Our wedge:** *the only app where the whole family starts the day with the stars and finishes it with a ticked checklist, in Hindi, Bengali or English, free, with no wearable needed and no data leaving the phone.*

To win against each group:
- **vs astrology apps:** family profiles, Vedic and Western systems, Indian languages, and real daily utility beyond reading.
- **vs Indian platforms:** a calm, Apple-quality design with no clutter and no pressure to pay for consultations.
- **vs fitness apps:** zero setup (no device needed), age-appropriate goals for kids to grandparents, and the daily horoscope as a reason to open the app every morning.

---

## 3. The engagement engine

The app is designed for **several short, useful visits a day**, each with a clear reward.

| When | Trigger | What the person does | Reward |
|---|---|---|---|
| Morning | Calendar reminder, later push (8:00) | Reads the horoscope, sees today's plan | +XP, "Star Reader" badge progress |
| Late morning / afternoon | Water and move reminders | Logs water, a walk, a stretch | Rings fill, XP toast, haptic tap |
| Evening | "Log today's wins" reminder | Ticks the rest, checks the family card | Perfect-day confetti, streak kept |
| Night | Wind-down reminder | Screen-free hour, sleep goal | Rest ring, "Dream Keeper" progress |
| Weekly | Sunday recap (Phase 1) | Sees the family's week, picks a plan | Plan stages, family badge |
| Monthly | Level-ups, festival challenges | Joins a seasonal challenge | Rank titles, limited badges |

**Gamification principles (non-negotiable):**
- **Reward healthy behaviour only.** XP comes from meeting a sensible goal, never from going beyond it. There's no reward for 15 glasses of water or crash dieting. Targets come from WHO, CDC/AASM and NHS guidance.
- **Encourage, never shame.** No guilt messages, no "you failed" screens. A missed day ends a streak quietly (a "streak freeze" arrives in Phase 1).
- **Family co-operation, not competition, for children.** The leaderboard is light-hearted. Family badges reward everyone keeping their streak together.
- **One celebration per action.** Pop-ups wait until the person pauses, and several badges at once share one sheet. (This is already built.)
- **Data stays with the family.** It's on-device today, and opt-in with encryption once accounts arrive.

---

## 4. Brand (decide this week)

The current name "ZodiacSign" on `zodiac-ruddy.vercel.app` is too generic to trademark, rank for or remember. Before any marketing:

1. **Pick a distinctive, pronounceable name** that works in Hindi and English, has no meaning in a major language that would put people off, is 2–3 syllables, and has the `.com` (or `.app`) available, plus matching Instagram, YouTube and X handles. Directions to brainstorm: celestial words (Nakshatra-, Tara-, Graha-, Astra-, Orbit-, Lumi-) or invented names (like Co-Star or Astrotalk).
2. **Register the domain and file the trademark** (India class 9/41/45, plus 35 for the future store).
3. **Brand system:** keep the existing cosmic palette (deep violet `#0d0221`, royal purple `#6c3fc5`, gold) and Cinzel + Nunito fonts. They already fit. Add a logo mark that reads well at 48 px (app icon) and on a share card.
4. **Voice:** warm, optimistic, never fear-based. **For guidance and entertainment**: never medical, financial or legal advice. This matters for app-store review, ad policy and trust.

---

## 5. What's already built (as of 13 Dec 2026)

**Foundation**
- [x] Next.js 15 PWA, installable, with offline support in the visitor's language and per-language manifests.
- [x] English, Hindi and Bengali on every page; SEO with structured data, publish/modified dates, hreflang and a sitemap.
- [x] Daily, weekly and monthly horoscope for 12 signs, sign profiles, compatibility, and the Tropical/Vedic sign finder.
- [x] Share widget on every page, share images per sign, and About/Privacy/Terms pages.

**Family wellness app**
- [x] **Today:** greeting, member switcher, three activity rings (Move, Hydrate, Rest), streak, level and XP bar, a "Next up" nudge, an interactive checklist (steppers and check buttons with haptics and XP toasts), today's horoscope with a fun "cosmic health note", plan progress, a family summary, and calendar reminders.
- [x] **Family:** up to 8 profiles. Collects only what the goals need: name, relation, date of birth, zodiac system, activity level, and optional height and weight. Age-appropriate goals for ages 1 to 65+. Health snapshot (BMI with the South Asian 23 cut-off note; children are referred to growth charts) and personal tips with three steps each and a one-tap plan. Backup, restore and delete-all.
- [x] **Achievements:** 7 ranks (Stardust to Galaxy), 23 badges, a 4-week streak heatmap, a family leaderboard, and progress sharing.
- [x] **Plans:** Step Up, Active Kid, Hydration, Calm Mind and Sleep Well. Each has stages; a stage is passed after 5 days at goal.
- [x] Original 3D-style vector icon set, confetti, a celebration sheet, an iOS-style bottom tab bar, and reduced-motion support.
- [x] Streak freeze: one automatic freeze per week.
- [x] **Adaptive notifications** (12 Dec): 6 daily moments (morning, two water breaks, lunch, movement, evening streak check, plus an optional wind-down). Each notification is personalised **on the phone** from today's progress ("5 glasses to go", "your 6-day streak needs 3 more tasks", "1 more day to unlock Hydration Hero", regional lunch ideas), and has **"+1 glass" / "+1 portion" buttons** that log without opening the app.
- [x] **Private family sharing** (12 Dec): invite link and QR code, end-to-end encrypted (AES-256, key only in the link), two-way sync between phones with conflict-free merging. Replaces the need for a login for families.
- [x] **Country and state** in profiles (pre-filled from the timezone): season-aware tips (heat, monsoon, winter by region) and regional food ideas.
- [x] **Share cards**: story (1080×1920) and post (1080×1080) images of level, streak, rings and badges, shared straight to WhatsApp or Instagram from the celebration pop-up or Achievements.
- [x] **Sprint 1 growth loop** (13 Dec, see `docs/GROWTH.md`): weekly recap with a 7-day chart, a Sunday 19:00 push and a share card; streak milestone celebrations and cards at 7/30/100/365 days; quiet hours (22:00–07:00 by default) and "pause until tomorrow"; invite links with a random code and Ambassador badges at 1, 3 and 10 friends; a WhatsApp channel follow button and a ready-to-paste daily post; privacy-first usage counts (daily totals only, opt-out, Do Not Track respected).
- [x] **Sprint 2 astrology depth** (13 Dec): daily Panchang page (`/panchang`) and a Today card: tithi, nakshatra (with pada), yoga, karana, vara, amanta month with Adhik detection, sunrise/sunset, moonrise/moonset, Rahu Kaal, Yamaganda, Gulika, Abhijit and an SVG moon phase, for 58 cities or the device's location; free Kundli (`/kundli`) with North Indian Lagna and Chandra charts, 9 grahas with degree, nakshatra, house and retrograde flags, and Vimshottari maha/antardasha; partner compatibility invite links (name and sign in the URL fragment, counted as referrals); sky alerts for retrograde stations and eclipses (with local visibility) on the Panchang page and as a push on event days. All astronomy runs on the device with `astronomy-engine` (Lahiri ayanamsa) and is unit-tested against known dates (Adhik Jyeshtha 2026, Diwali, Ram Navami, the 2 Aug 2027 eclipse).
- [x] Engine with unit tests. XP, levels, streaks and badges are **derived from the logs**, so they can't drift or be double-awarded.

**Still open from Phase 0**
- [ ] Own domain and brand (section 4).
- [x] Privacy-friendly analytics (13 Dec).
- [ ] Search Console.
- [ ] Native-speaker review of the Hindi and Bengali copy; legal review of Privacy and Terms.

---

## 6. Product roadmap

**Reality check:** 10 lakh DAU needs about 35–50 lakh monthly users (daily-habit apps run at 20–30% DAU/MAU, and the family checklist should push us towards the top of that range). Built organically, that's 18–30 months. Paid acquisition or a seed round can shorten it to 12–18.

| Milestone | Target | DAU |
|---|---|---|
| M0: Private beta, 50 families, own domain | Dec 2026 | 100+ |
| M1: Public launch ("New Year, New Habits"), push notifications | Jan 2027 | 5k |
| M2: Accounts, family circle, Health Connect / HealthKit | Mar 2027 | 15k |
| M3: Android + iOS apps with widgets, kundli | May 2027 | 40k |
| M4: 20 languages, seasonal challenges, programmatic SEO | Sep 2027 | 1 lakh |
| M5: Family Plus + reward partners | Dec 2027 | 3 lakh |
| M6: **10 lakh DAU → zodiac store** | 2028 | 10 lakh |

### Phase 1: Habit loop (Dec 2026 – Jan 2027)
- [x] **Real push notifications** *(built 11 Dec; goes live once secrets are set and the site is promoted)*: Web Push (VAPID), with subscriptions in Neon (Singapore) and a Neon scheduled trigger every 5 minutes calling the site's sender. Timezone-aware, localised, claim-before-send, and turning off deletes the data. Calendar files remain as the fallback. See `docs/PUSH.md`.
- [x] **Streak freeze** *(done 10 Dec)*: one automatic freeze per week (Mon–Sun) covers a missed day. It earns no XP, shows as an icy day on the heatmap, and the next morning's nudge explains it. A second missed day in the same week still ends the streak.
- [x] **Sunday recap** *(done 13 Dec)*: weekly summary on Awards, Sunday push, banner on Today, shareable image.
- [x] **Shareable achievement cards** *(done 12–13 Dec)* for level-ups, badges, streak milestones and the weekly recap.
- **Motion polish:** Lottie animations for level-ups, sound effects (off by default), and a home-screen-style "Today" widget card.
- [x] **Analytics** that respect privacy *(done 13 Dec)*: daily event totals only, no personal data, opt-out and Do Not Track.
- [ ] **WhatsApp channel**: create it, set `NEXT_PUBLIC_WHATSAPP_CHANNEL_URL`, post `/api/daily-post` daily (see `docs/GROWTH.md`).

### Phase 2: Accounts, social profiles and sync upgrades (Feb – Mar 2027)
- **Google and Apple sign-in, optional,** for account recovery on a new phone. It would wrap the existing encrypted family key (the key stays end-to-end; the account only stores it encrypted with a passkey or recovery code).
- **Link social profiles** (Instagram, YouTube, X, Facebook handles) to a user's profile: shown on shared cards ("@handle"), used for creator attribution and the referral programme. Handles only; no posting on anyone's behalf.
- **Referral rewards:** "Ambassador" badges for 1, 3 and 10 families who join from your invite or card link (tracked with a `?ref=` code, no personal data).
- **Server-side data for accounts, encrypted at rest,** with region choice (India first). Export and delete on the server too. Verifiable parental consent for children's data under India's DPDP Act.
- **Automatic tracking:** steps and sleep imported from Health Connect (Android) and HealthKit (iOS) through the native apps. This removes the biggest friction in manual logging.

### Phase 3: Native apps and astrology depth (Mar – May 2027)
- **Android and iOS** with Capacitor: native local notifications, home-screen widgets (rings plus the daily horoscope), and App Store / Play Store launch.
- **Windows, macOS and Linux** with Tauri, plus the Microsoft Store via PWABuilder.
- **Horoscope engine v2:** real planetary positions (`astronomy-engine`, MIT licence), an LLM writing from a structured "sky of the day", and automated safety and repetition checks.
- **Kundli / birth chart** and Vedic panchang (tithi, nakshatra, rahu kaal) in the morning card.

### Phase 4: Content, community and scale (Jun – Sep 2027)
- **Guided audio:** breathing and short meditations (2–10 minutes) for the Calm Mind plan, recorded in all languages.
- **Seasonal family challenges:** a 9-day Navratri challenge, a monsoon water challenge, a "New Year, New Habits" 21-day challenge, each with limited-edition badges.
- **More plans:** strength for seniors (balance and falls prevention), an exam-season sleep plan for teens, and a post-festival reset.
- **20 languages** and programmatic SEO (section 8.1).

### Phase 5: Monetise (Oct – Dec 2027) → store at 10 lakh DAU
- **Family Plus** (₹149/month or ₹999/year): more than 8 members, advanced plans, long-term insight charts, extra themes and icons, ad-free.
- **Reward partners:** redeem XP for discounts with healthy-food, fitness and wellness partners (affiliate first). This proves purchase intent before the store.
- **Zodiac store** at 10 lakh DAU (as planned): sign-matched recommendations, certified gemstones, no health-cure claims.

---

## 7. Health and data compliance (review before each phase)

| Area | What it means for us |
|---|---|
| **Not a medical device** | Keep every claim to general wellness: no diagnosis, no treatment, no disease names in goals. BMI is shown with ranges and a "see a doctor" route. Any future feature that interprets symptoms needs a regulatory check (CDSCO in India). |
| **India DPDP Act 2023** | On-device data today means we don't process it. Once data reaches a server (Phase 2): a clear notice, consent, purpose limitation, deletion on request, a breach plan and **verifiable parental consent for under-18s**. |
| **GDPR / CCPA** | The same controls if we target the EU or US: data export, deletion and minimal collection (already practised). |
| **App stores** | Apple's health-data rules (no advertising use of health data, a clear privacy label) and Google Play's Health Connect permissions declaration. |
| **Children** | Children don't sign in themselves; a parent or guardian manages their profile. No ads and no social features on child profiles. |
| **Advertising (ASCI)** | No health-benefit claims for products. Astrology is always labelled as guidance or entertainment. |

A lawyer should review Privacy and Terms before Phase 2 launches.

---

## 8. Launch and growth strategy

### 8.1 Organic search (expected to bring ~50–60% of traffic)
Page templates × languages, all generated from structured data:

| Template | Count | × 20 langs |
|---|---|---|
| Sign hub pages | 12 | 240 |
| Daily/weekly/monthly/yearly horoscope per sign | 12 × 4 | 960 (refreshed constantly) |
| Compatibility pairs ("Leo and Scorpio compatibility") | 78 | 1,560 |
| Nakshatra, planet, house, number, tarot pages | ~150 | 3,000 |
| Birthday pages ("born on 14 March") | 366 | 7,320 |
| Festivals, eclipses, retrogrades (time-bound) | ~50/yr | 1,000/yr |

That's 10k+ high-intent pages. Requirements: original text per page (not thin AI filler), schema.org markup (`FAQPage`, `Article`), and internal linking between pages.

### 8.2 Share loops (most of our free growth)
- A daily share card per sign (1080×1920 for Stories, 1200×630 for WhatsApp/X) with the brand and URL on it.
- "Send to your Scorpio friend" compatibility invites. The recipient must enter their birth date, which turns them into a user.
- Prominent WhatsApp share button. In India, WhatsApp is the main way content spreads.

### 8.3 Short video and social (daily, automated)
- Make 12 short videos a day (one per sign) from the same daily content: YouTube Shorts, Instagram Reels, Moj/Josh. Text-to-video templates keep production cost near zero.
- Channels in Hindi + English first, then regional languages.
- Collaborate with micro-influencers (10k–100k followers) in the astrology, spirituality and lifestyle niches. Pay per install, not flat fees.

### 8.4 App store optimisation
- Localised store listings in all 20 languages, screenshots that show the daily card, and a 15-second preview video.
- **Apple review risk:** guideline 4.3 rejects generic "template" astrology apps. Differentiate with real charts, multiple languages, widgets and personalisation.

### 8.5 Launch sequence
1. **Private beta (Dec 2026):** 50 families from friends, colleagues and parent WhatsApp groups. Goal: D7 retention above 35% and at least 2.5 sessions a day. Interview 10 families.
2. **"New Year, New Habits" launch (1 Jan 2027):** a 21-day family challenge with a limited badge. Product Hunt, Indian startup communities, and parenting and lifestyle creators in Hindi and Bengali.
3. **Makar Sankranti / Uttarayan push (14 Jan 2027):** a horoscope-plus-wellness special and share cards.
4. **Partnerships (Feb–Apr 2027):** schools (class challenges, run by parents), housing societies and RWAs, and corporate wellness programmes. Each comes with a "family circle" invite code (Phase 2).
5. **App store launch (Apr 2027):** time it with a major astrological event and a creator burst.
6. **Seasonal peaks:** New Year, Holi, Navratri/Durga Puja, Diwali and eclipses. Publish challenges and content 2–3 weeks ahead.

### 8.6 Retention
- **Several daily touchpoints** (section 3). Reminders are chosen by the person, never spammy, and capped at 5 a day.
- **Targets:** D1 45%, D7 25%, D30 15%; 2.5 sessions a day per active user.

---

### 8.7 Social sharing engine (reach without ad spend)

| Moment | What we prompt | Format |
|---|---|---|
| Badge or level-up (built) | "Share" button in the celebration | Story + post card |
| 7 / 30 / 100-day streak | Milestone card with the flame count | Story card |
| Perfect week | Weekly recap card (rings for 7 days) | Story card |
| Family badge "Constellation" | Family card with every member's avatar | Post card |
| Daily horoscope | Sign-of-the-day card, one per sign | Story card, auto-generated daily for our own channels too |
| Festival or season challenge | Limited-edition challenge badge card | Story + post |

Rules:
- Every card carries the brand and a short link with a `ref` code.
- Sharing is always one tap and always optional; we never auto-post.
- Cards follow the user's language.
- Measure shares per DAU and installs per share (K-factor) weekly.

**Our own channels:** auto-publish 12 sign cards a day to Instagram, Facebook, YouTube Shorts and a WhatsApp Channel, from the same daily data. Weekly "family of the week" features need the family's opt-in.

## 9. KPIs to review weekly

| Area | Metric | Phase 1 target |
|---|---|---|
| Growth | DAU, MAU, DAU/MAU | 5k DAU, 30% |
| Habit | Share of DAU completing ≥ 3 tasks; perfect days per user per week | 60%; 2 |
| Engagement | Sessions per user per day; reminder opt-in | 2.5; 50% |
| Family | Share of users with ≥ 2 profiles; family badges per week | 35%; rising |
| Plans | Plan starts per active user; stage pass rate | 0.4; 50% |
| Retention | D1 / D7 / D30 | 45 / 25 / 15 % |
| Virality | Shares per DAU (horoscope plus achievements); K-factor | 0.2; 0.3 |
| Quality | Core Web Vitals, crash-free, audit and journey tests | All green, 99.5%, 100% pass |
| Revenue (Phase 5) | Family Plus conversion; partner redemption CTR | 2%; 4% |

---

## 10. Bootstrapped team and budget

| Stage | People | Monthly spend (approx.) |
|---|---|---|
| Phase 1 | Founder + AI-assisted dev; 1 part-time content/translation reviewer | ₹15–30k (domain, Vercel Pro, push and email, LLM API) |
| Phase 2–3 | + 1 mobile dev, + 1 designer (motion and illustration), + part-time health content reviewer (dietitian or physio) | ₹2–4 lakh |
| Phase 4–5 | + growth marketer, + community and partnerships lead, + support | Funded by Family Plus, partners, or a seed round at ~1 lakh DAU |

The **health content reviewer** matters: every goal and tip should be checked by a qualified professional before scaling.

---

## 11. Next 14 days

| # | Task | Owner |
|---|---|---|
| 1 | Choose brand name, buy domain, reserve social handles | Founder |
| 2 | Point domain at Vercel; update `siteUrl` in `lib/site.js` | Dev |
| 3 | Recruit 50 beta families; set up a feedback WhatsApp group | Founder |
| 4 | Privacy-friendly analytics (event counts only) + Search Console | Dev |
| 5 | ~~Web Push backend~~ ✅; set the 2 secrets and promote to production | Founder + Dev |
| 6 | ~~Streak freeze~~ ✅ · Sunday recap card | Dev |
| 7 | ~~Achievement share cards~~ ✅; streak-milestone and weekly-recap cards next | Dev |
| 8 | Native-speaker review of Hindi and Bengali copy (app + site) | Reviewer |
| 9 | Health reviewer checks every goal, tip and plan | Reviewer |
| 10 | Plan the "New Year, New Habits" 21-day challenge and creative | Founder/creator |

---

## 12. Technical architecture

```
            ┌──────────── Next.js 15 (App Router) ─────────────┐
 Web/PWA ─▶ │ SSG/ISR pages · i18n routes · OG images · API     │
 Android ─▶ │ (Capacitor shell)        iOS ─▶ (Capacitor shell) │
 Desktop ─▶ │ (Tauri shell / MS Store PWA)                      │
            └───────────────┬───────────────────────────────────┘
                            │
     ┌──────────────────────┼──────────────────────────┐
 Postgres (Neon)    Daily content job (cron)     Push / Email / WhatsApp
 users, charts,     astronomy → LLM → QA →       FCM · APNs · Web Push
 saved signs        cached JSON per locale        Resend · WA Business API
```

- **Hosting:** Vercel (edge cache; ISR is cheap at scale because almost all traffic is cacheable). Costs grow with dynamic requests, so keep pages static.
- **Data model:** keep content (static, translatable, versioned in git) separate from user data (Postgres).
- **Quality:** TypeScript migration over time, Playwright smoke tests, Lighthouse CI ≥ 90.
- **Security/privacy:** birth date, time and place are personal data. Comply with India's DPDP Act 2023, GDPR and CCPA. Collect the minimum, allow deletion, no selling of data.

---


## Appendix: adding a language

1. Add the code to `locales`, `localeNames` and `ogLocales` in `i18n/routing.js`.
2. Copy and translate (keeping the keys): `messages/en.json`, `content/signs/en.json`, `content/horoscope/en.js` and `content/pages/en.json`.
3. Register the new files in `lib/zodiacData.js` (`content`), add the sign names to `NAMES` in `lib/signs.js`, `lib/dailyHoroscope.js` (`pools`, `terms`) and `components/InfoPage.js` (`content`).
4. Add the launch date to `LOCALE_LAUNCH` in `lib/seo.js` (it becomes the translation's `datePublished`).
5. If the script needs it, add a font in `SCRIPT_FONTS` (`app/[locale]/layout.js`) and an `html[lang='<code>']` rule in `app/globals.css`.
6. Run `npm run build`, then the audit (all pages × all languages).

## Appendix: SEO conventions

- **Dates:** every page's `datePublished` / `dateModified` comes from `PAGES` in `lib/seo.js`. The same values feed the JSON-LD, the visible "Published / Updated" line and the sitemap `lastmod`. **When you materially change a page's content, bump its `modified` date there.** Never bump dates without a real change: Google treats fake freshness as spam. Horoscope and sign pages update daily automatically because their reading changes daily.
- **Structured data:** one JSON-LD `@graph` per page (Organization, WebSite, the page, BreadcrumbList, plus Article on sign pages), built by `pageGraph()`.
- **Share images:** `/og/<sign>.png` and `/og/default.png` are generated at build time (`app/og/[file]/route.js`).
- **Every content page** ends with the shared `ShareBar`; the horoscope also has an inline "share this reading".

## Appendix: wellness engine conventions

- **Code:** `lib/wellness/engine.js` (pure functions, unit-tested), `lib/wellness/store.js` (on-device storage, versioned), `components/wellness/*` (screens).
- **Goals by age** (`baseTargets`): sleep from AASM/CDC ranges; activity from WHO (180 min any activity for ages 1–4, 60 min for 5–17, steps for adults); 5 portions of fruit and veg (WHO); fluid in glasses (NHS guidance); balance exercises for 65+ (WHO).
- **Everything is derived:** XP, levels, streaks, badges and plan stages are recalculated from the daily logs. Never store totals. Each day stores a snapshot of that day's goals (`_t`), so changing a profile or plan never rewrites history.
- **Adding a task, badge or plan:** add it to `TASKS`, `BADGES` or `planDefs`, add its strings under `tasks`, `badges` or `plans` in all three message files, and extend the unit tests.
- **Before shipping:** run the engine tests, the journey test (first run → logging → plans → family → reminders → backup/restore) and the site audit.

## Appendix: competitive feature backlog (December 2026)

Scored for impact on daily return and effort to build (1 to 5). ★ = build first. Interactive version with an impact/effort map: shared separately as a page.

Recommended order: Sprint 1 quick wins (#1, #2, #3, #27, #31, #34), Sprint 2 astrology depth (#7, #10, #9, #14), Sprint 3 AI coach in three languages (#24, #25, #21).

### A. Daily-return quick wins

| # | Feature | What it does | Seen in | Impact | Effort |
|---|---|---|---|---|---|
| 1 ★ | Weekly recap card | A Sunday story card of the family's week: streaks, water, best day | Spotify Wrapped, Duolingo | 5 | 1 |
| 2 ★ | Streak milestone cards | Shareable cards at 7, 30, 100 and 365 days | Duolingo | 4 | 1 |
| 3 | Quiet hours and snooze | No reminders in chosen hours; snooze one for an hour | Headspace | 3 | 1 |
| 4 | Read-aloud horoscope | Today's reading spoken in English, Hindi or Bengali | AstroSage | 4 | 2 |
| 5 | App badge and widget | Badge count of open tasks on the home-screen icon | Apple Fitness rings | 4 | 2 |
| 6 | Daily cosmic quiz | Three questions a day for XP | Duolingo | 3 | 2 |
| 7 ★ | Panchang and moon phase | Tithi, nakshatra, rahu kaal and moon phase on Today | Drik Panchang, AstroSage | 5 | 2 |
| 8 | Festival and fast reminders | Diwali, Durga Puja, Eid, Pohela Boishakh, Ekadashi and more | Drik Panchang | 4 | 2 |

### B. Astrology depth

| # | Feature | What it does | Seen in | Impact | Effort |
|---|---|---|---|---|---|
| 9 | Birth chart (kundli) | Lagna, planets in houses, navamsa, dasha periods | AstroSage, Co-Star | 5 | 4 |
| 10 | Compatibility invite | Send a link; both enter birth details; see the match | The Pattern, Co-Star | 5 | 3 |
| 11 | Personal daily transits | Today's planets read against the user's own chart | Co-Star, CHANI | 5 | 4 |
| 12 | Guna milan (36 points) | Traditional matchmaking score with explanation | AstroSage | 4 | 3 |
| 13 | Muhurat finder | Good times for travel, purchase, ceremonies | Drik Panchang | 3 | 3 |
| 14 | Retrograde and eclipse alerts | A push the day before, with what it means for the sign | Co-Star | 4 | 2 |
| 15 | Daily tarot pull | One card a day with a short reading | Labyrinthos, Sanctuary | 3 | 2 |
| 16 | Numerology and lucky colour | Lucky number and colour of the day | AstroSage | 3 | 1 |

### C. Health depth

| # | Feature | What it does | Seen in | Impact | Effort |
|---|---|---|---|---|---|
| 17 | Steps from the phone | Health Connect on Android, HealthKit on iOS (needs native apps) | Google Fit, Apple Health | 5 | 4 |
| 18 | Cycle tracking | Private, on-device period and cycle log | Flo, Clue | 4 | 3 |
| 19 | Sleep log and wind-down | Bedtime, wake time and an evening routine | Sleep Cycle | 4 | 2 |
| 20 | Indian food log | Dal, roti, rice, fish curry portions; photo optional | HealthifyMe | 5 | 4 |
| 21 ★ | Medicine reminders | Doses for elders, with a family alert when missed | Medisafe | 5 | 2 |
| 22 | Breathing and yoga sessions | Short guided sessions, suggested by sign and season | Cult.fit, Calm | 4 | 3 |
| 23 | Weight trend and goal | Monthly chart against a healthy range | HealthifyMe | 3 | 2 |

### D. AI coach

| # | Feature | What it does | Seen in | Impact | Effort |
|---|---|---|---|---|---|
| 24 | Ask-the-astrologer chat | AI answers in three languages, with clear limits | Astrotalk, Nebula | 5 | 3 |
| 25 | Weekly plan adjustments | The coach raises or eases targets from last week's logs | Noom | 4 | 3 |
| 26 | Voice logging | "Drank two glasses" logs water | Google Assistant | 3 | 3 |

### E. Social reach

| # | Feature | What it does | Seen in | Impact | Effort |
|---|---|---|---|---|---|
| 27 ★ | Referral codes | Invite friends; earn an Ambassador badge and streak freezes | CRED, Dropbox | 5 | 2 |
| 28 | Family challenges | A weekly team goal and a friendly leaderboard | Fitbit challenges | 4 | 2 |
| 29 | Sign community rooms | Moderated rooms per sign | Co-Star | 3 | 4 |
| 30 | Auto video horoscopes | Daily 15-second vertical video for Reels and Shorts | Instagram creators | 4 | 3 |
| 31 ★ | WhatsApp channel | Daily horoscope post linking back to the app | AstroSage | 5 | 1 |

### F. Platform and trust

| # | Feature | What it does | Seen in | Impact | Effort |
|---|---|---|---|---|---|
| 32 | Google and Apple sign-in | Optional backup of the family key | Most apps | 4 | 3 |
| 33 | Play Store and App Store | Android TWA first, then iOS via Capacitor | All rivals | 5 | 3 |
| 34 ★ | Privacy-first analytics | Funnels and retention without tracking people | Plausible, Umami | 5 | 1 |
| 35 | Offline wiki search | Search all sign and planet pages in three languages offline | Wikipedia app | 4 | 2 |
| 36 | More Indian languages | Tamil, Telugu, Marathi, Gujarati | AstroSage | 5 | 3 |
| 37 | Medical review of tips | A named reviewer and sources on every health tip | Healthline | 4 | 2 |

### G. Revenue

| # | Feature | What it does | Seen in | Impact | Effort |
|---|---|---|---|---|---|
| 38 | Premium plan | Detailed kundli PDF, yearly forecast, no ads | AstroSage | 4 | 3 |
| 39 | Gemstone store | Certified stones and rudraksha | AstroSage, GemPundit | 4 | 4 |
| 40 | Live astrologer consults | Paid chat and call with vetted astrologers | Astrotalk | 5 | 5 |
| 41 | Print-on-demand gifts | Sign mugs, posters and phone cases | Etsy sellers | 3 | 2 |
