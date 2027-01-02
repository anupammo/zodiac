# 2027 yearly horoscope: design

Anchor pages for "Aries horoscope 2027", "मेष राशिफल 2027" and "মেষ রাশিফল ২০২৭": a hub with a
birth-date calculator (the home hero's spin), 24 sign pages (12 Western, 12 Vedic) in English,
Hindi and Bengali, and a "keep it in the app" path. Every forecast comes from the real 2027 sky,
computed by code at build time. Branch `y-design` (from `v2`).

**Status of this branch:** the data layer, the plan, the content schema, the validator, static
routes with placeholder rendering, OG cards, sitemap and middleware entries are done and tested.
Branch `y-engine` (from `y-design`) adds the page UI, the calculator (`YearReveal` with the home
hero's `ZodiacFinder` and `ZodiacWheel`), the CTA island (`YearCta`), internal links, the evergreen
redirects, the analytics events and the month-ahead push. The writers' texts
(`content/yearly/{en,hi,bn}.js`, all `READY = true`) are merged into `y-engine`, so all three
languages are live (indexable, in the sitemap and hreflang). The dev fixture is gone: the
composition and push tests run on the real files.

Integration notes (code side):
- Fact lines without a sign of their own (a body's house on the 1st, the Sun's shift) fill
  `{sign}` / `{sign_l}` with the sign of that house (whole-sign houses).
- Every place that fills `ui.crumbSign` or `ui.switchTo` gets all sign forms (`signVars`);
  `ui.otherSystem` (hub, no sign) and `ui.moonSignNote` (card: `{sign}` only) have tighter bounds.
- `planet.*` and `station.*` may use `{planet}` / `{planet_g}` (hi: बृहस्पति on Western, गुरु on Vedic).
- A station text (2 variants) or an eclipse text (1 per house) already used on a page falls
  back to its plain fact line, so no sentence repeats on a page (Mercury stations 3× a year,
  two Vedic lunar eclipses in Makara). A month's event lines are in date order.
- A station's event line is two sentences (`stationLine`): the station (or `stationMore`)
  sentence, a bare fact frame (body, date, house and area, no meaning clause: the dates are
  the same on all 12 pages of a system, so any house-neutral clause there would repeat on
  each), then `stationHouse[house][type][hv]`, what the turn means in that house. The year's
  stations of a type take the three variants in turn (`hv` = j mod 3, the next free one if
  the page has used it), so a house sentence is on at most 2 of a system's 12 pages (2027: 5
  retrograde and 6 direct stations). Tested: each sentence on at most 2 pages, every 6-word
  run that reaches past the frame on at most 3, and the frame at most 13 words of its own
  (en; ×1.45 hi/bn).
- Bengali dates use fixed short month names (`২৪ ডিসে`, `১৩ এপ্রিল`) instead of ICU's visarga
  forms; the energy strip and month chips use per-language month labels (`fmt.label`), never a
  code-unit slice that would cut a conjunct.
- The hub card adds its own arrow: a trailing `→` in `ui.readFull` is dropped there.

## 0. Decisions at a glance

| Question | Decision |
|---|---|
| Western URLs | `/horoscope/2027` (hub), `/horoscope/2027/<slug>` |
| Vedic URLs | `/rashifal/2027` (hub), `/rashifal/2027/<slug>` |
| Languages | `/…` en, `/hi/…`, `/bn/…` (as everywhere: `localePrefix: 'as-needed'`) |
| Slugs | the twelve English slugs of `lib/signSlugs.js` in every language and both systems |
| Western vs Vedic | separate pages, separate canonicals (the content differs); each links to the other |
| hreflang | between the same page in the languages that are **ready**; `x-default` = English |
| Future years | add `2028` to `YEARS` in `lib/yearly/years.js`; 2027 pages stay where they are |
| Evergreen | `/horoscope/yearly` and `/rashifal/yearly`: 307 to the current year (not in the sitemap, not linked internally) |
| Rendering | SSG (`generateStaticParams`, `dynamicParams = false`, no `revalidate`); zero database per view |
| Texts | `content/yearly/{en,hi,bn}.js`, one writer per language, exact keys in `content/yearly/schema.js` |
| Language goes live | when its file has `READY = true` and passes the validator; until then noindex, out of the sitemap and hreflang |
| Monthly push | yes, without a migration: the sign reminder's morning on the 1st carries "your month ahead" (section 10) |
| Home greeting link (`NEW_YEAR.href`) | **`/horoscope/2027`** (stable; the Vedic hub is `/rashifal/2027`) |

## 1. Product and UX

### Hub (`/horoscope/2027`, `/rashifal/2027`)

1. **Hero calculator**, the home hero reused, not copied:
   - `components/ZodiacFinder.js` (the slim date row + the zodiac toggle + its status region) and
     `components/ZodiacWheel.js` with `components/WheelSky.js` (the spin to the sign through
     `lib/heroReveal.js`). Same spin, same overshoot, same phone scroll-then-spin, same Reduce
     Motion handling (the ring jumps, the sign lights where it stands; `WheelCentre` already does it).
   - The toggle starts on **Western** on `/horoscope/2027` and on **Vedic** on `/rashifal/2027`
     (new optional prop `defaultSystem` on `ZodiacFinder`, default `'tropical'`, so the home page is unchanged).
   - After the ring lands: **the summary card** of that sign and system (new client island
     `components/yearly/YearReveal.js`, subscribed to `lib/heroReveal.js` like `WheelCaption`):
     eyebrow "Your 2027 at a glance", the sign's name, the **headline**, the **3-line summary**,
     **best months** and **pace yourself** months, the **12-month energy strip**
     (`components/yearly/EnergyStrip.js`, shared with the server pages), then the primary link
     "Read the full {sign} 2027 forecast →" to the sign page of the chosen system, and a quiet
     "Also read the Vedic version" link. It replaces `WheelCaption` on the hub.
   - Switching the toggle after a reveal does what the home page does (the short way round) and
     the card switches to the other system's sign and summary.
   - Vedic result: a one-line note under the card: rashifal is read from the Moon sign; the date
     gives the sidereal Sun sign; "Find your Moon sign" → `/kundli` (`ui.moonSignNote`).
   - Vedic result (the Vedic hub, or the Western hub toggled to Sidereal): the card also offers
     to save the visitor's sign, as the home hero does: the Western sign of the same birth date,
     by name ("Save Western sign: Aries" under Meena for 21 Mar 1990), never the rashi
     (`RevealSignButton` in `components/kit/MySignButton.js`, shared with `WheelCaption`; stored
     `{ slug, v: 1, sys: 'tropical', from: 'sidereal' }`; `my_sign` `set-western`). When both
     systems give the same sign it is the usual "Remember {sign}". When they differ, the card's Western link
     goes to the saved sign's Western page too (`/horoscope/2027/aries`), not the rashi's
     namesake, so the two never name different signs. Western results keep their
     actions (no save in the card; the Western sign pages' YearCta has Remember). No morning
     reminder next to it, as on the home hero.
   - No layout shift: the card slot has a fixed `min-height` from the first paint (skeleton lines
     with the same line boxes as the real card), like `.kit-home-slot`.
2. **Grid of the 12 signs** (server-rendered, crawlable): each card has the sign's yearly page
   link as its title, the headline, best months and the energy strip. This is also the fallback
   for people who know their sign and for crawlers. The hub is the `ItemList`.
3. **Intro** (2 paragraphs), **the year's sky for everyone** (3 paragraphs + the computed list
   of slow-planet ingresses, stations and eclipses), **FAQ** (5), method note, share.

### Sign page (`/horoscope/2027/aries`, `/rashifal/2027/aries`)

Order (short summary first, details below, as asked):

1. Header: breadcrumb, eyebrow ("2027 yearly horoscope"), H1 ("Aries Horoscope 2027"), the
   headline as subtitle.
2. **At a glance** card: the 3 summary lines; best months and pace-yourself months (links to
   the month sections); the energy strip (each cell links to its month); the energy hint
   ("relative to your own year"); Vedic: the Moon-sign note; the link to the other system.
3. **Key themes**: love and relationships, work and money habits, health and wellbeing
   routines (three cards, authored per sign and system, non-advisory).
4. **Your 2027 sky**: where Jupiter and Saturn (and Rahu/Ketu in Vedic) are all year, with
   houses and date ranges (computed).
5. **Month by month**: a sticky horizontal month chip bar (anchors `#m01`…`#m12`, chips coloured by
   tone), then 12 `<section id="mNN">`, each:
   - H3 "January 2027: Steady Steps Forward" (`ui.monthHeading`, `month.title[sunHouse]`)
   - the **focus/ease indicator**: a badge Ease / Steady / Focus with its hint
   - the month intro (the Sun's house), two planet paragraphs (section 7), the month's station
     and eclipse lines as a short list, then "Lean into:" / "Go gently with:" (one bullet each)
   - `<details>` "In the sky": the transits behind it (computed fact lines)
   All month text is server-rendered and visible (only the fact list is inside `<details>`), so
   nothing depends on JS and nothing moves.
6. **Key dates of 2027**: Jupiter/Saturn/Rahu ingresses, every station, every eclipse, (Vedic)
   Makar Sankranti, each with its house, and "Read more" to `/sky/<slug>` where an explainer
   exists (`explainerFor()` in `lib/yearly/facts.js`: today the Mercury retrograde, the February
   eclipses and Makar Sankranti).
7. **Keep it in the app** (section "Register" below).
8. **FAQ** (5, `<details>`), method note (with the ayanamsa note on Vedic pages), disclaimer.
9. Share bar (`ShareBar`, text `meta.shareText`).

### Register / keep it in the app (`components/yearly/YearCta.js`, client island)

Four actions, in this order, each its own existing component or flow:

1. **Remember {sign}**: `MySignButton` (writes `zs.mySign` via `lib/mySign.js`). After saving,
   dispatch `ENGAGED_EVENT` (`components/InstallPrompt.js`) so the install banner may appear.
2. **Install the app**: the existing install flow (the `beforeinstallprompt` event where the
   browser offers it, the iOS "Add to Home Screen" hint otherwise, nothing inside in-app
   browsers: `inAppBrowser()`); hidden when already standalone.
3. **Sign in with Google** (only when `accountsEnabled`): `GoogleButton`. Honest copy: it syncs
   profiles, family and plans. The remembered sign (`zs.mySign`) is **not** part of the account
   sync today (`lib/account/client.js` syncs the wellness store only); adding it means changing
   `sharedPart()` and the synced data shape, a separate task, out of scope here.
4. **Morning reminder for {sign}**: `SignReminder` (the existing sign push, `surface="yearly"`),
   which also gets the monthly line on the 1st (section 10).

**Vedic pages offer neither 1 nor 4.** The saved sign and the push sign are the visitor's
tropical sun sign everywhere in the app (daily horoscope, the month-ahead line), and a rashi is
usually a different sign (tropical = sidereal + about 24°: only about 1 in 5 people who read
their sidereal-Sun page share the sign). Saving `aries` from Mesha's page would quietly change
the visitor's sign. Vedic pages use `ui.ctaLeadVedic`, say why (`ui.ctaVedicNote`) and link to
the Western calculator (`ui.ctaVedicLink`); install and sign-in stay. These pages have no birth
date, so they cannot offer the Western sign instead; the home finder and the Vedic hub's result
card, which have one, do (section 13).

## 2. Routes and URLs

| Page | en | hi | bn |
|---|---|---|---|
| Western hub | `/horoscope/2027` | `/hi/horoscope/2027` | `/bn/horoscope/2027` |
| Western sign | `/horoscope/2027/aries` | `/hi/horoscope/2027/aries` | `/bn/horoscope/2027/aries` |
| Vedic hub | `/rashifal/2027` | `/hi/rashifal/2027` | `/bn/rashifal/2027` |
| Vedic sign | `/rashifal/2027/aries` | `/hi/rashifal/2027/aries` | `/bn/rashifal/2027/aries` |

78 pages in all (2 hubs + 24 signs, × 3). Files:

```
app/[locale]/horoscope/(daily)/{layout,page}.js      the daily horoscope, moved into a route group
app/[locale]/horoscope/[year]/{layout,page}.js       Western hub      → components/yearly/YearHubPage.js
app/[locale]/horoscope/[year]/[slug]/page.js         Western sign     → components/yearly/YearSignPage.js
app/[locale]/rashifal/[year]/{layout,page}.js        Vedic hub
app/[locale]/rashifal/[year]/[slug]/page.js          Vedic sign
```

- **Why the route group**: `app/[locale]/horoscope/layout.js` sent the daily page's client
  messages (about 31 kB: app, cosmic, kit…) to everything under `/horoscope`. In
  `horoscope/(daily)/` they reach `/horoscope` only; the yearly pages get their own short list
  (`ROUTE_NAMESPACES['horoscope/[year]']`). URL unchanged.
- **Why `/rashifal/…` for Vedic**: it is the word Hindi and Bengali searchers type (राशिफल,
  রাশিফল, "mesh rashifal 2027"), it keeps the two systems in two clean trees (separate
  canonicals, no query strings, no duplicate-content risk) and it reads right in English for
  "Vedic" ("Mesha Rashifal 2027: Vedic Aries Yearly Horoscope").
- **Why English slugs everywhere**: one list for the middleware, the sitemap, hreflang and the OG
  route; transliterated slugs (`mesh`, `vrishabh`) have several spellings and gain little.
- **Canonical**: each page is its own canonical. The Western and Vedic pages of a sign are
  different documents (different houses, months and texts), linked to each other
  (`ui.switchTo`), never canonicalised to each other.
- **hreflang**: `lib/yearly/pages.js alternates()`: the same path in each **ready** language,
  `x-default` the English one (when English is ready). A language that is not ready is not
  offered to the others and is `noindex, follow` itself.
- **404s**: `dynamicParams = false`; the middleware also sends `/(horoscope|rashifal)/<not a
  year>` and `/<year>/<not a slug>` to the 404 before rendering (`isYear`, `isSlug`).
  `/rashifal` alone has no page (404) until a builder decides otherwise (see evergreen).
- **Future years**: `YEARS = [2027, 2028]` builds both; `CURRENT` moves to 2028 on 1 December
  2027 (the kit's year section already looks ahead from 1 December: `yearShown()` in
  `lib/siteDay.js`); then internal links point to 2028, the 2027 pages stay, get a top banner
  "2028 is here →" from 1 December 2027, and keep their canonical and their traffic.
- **Evergreen entry**: `/horoscope/yearly` and `/rashifal/yearly` (and the `/hi`, `/bn`
  versions) → 307 to `hubPath(system, CURRENT)`, in `next.config.js` `redirects()` (runs before
  the middleware). For push links, app shortcuts and printed QR codes only; not in the sitemap;
  internal links always use the real year URL (no redirect hops for crawlers).

## 3. SEO

### Titles and descriptions (the words people type first)

Search phrasing patterns (Google autocomplete and the titles that rank for them): English
"Aries Horoscope 2027", "Aries 2027 horoscope yearly predictions", "Aries 2027 monthly";
Vedic English "Mesh rashi 2027", "Aries Vedic horoscope 2027"; Hindi "मेष राशिफल 2027",
"मेष राशि 2027", "वार्षिक राशिफल 2027"; Bengali "মেষ রাশিফল ২০২৭" (Bengali digits, often
also Latin "2027"), "রাশিফল ২০২৭", "বার্ষিক রাশিফল". Patterns the writers fill (`meta.*`):

| | Western | Vedic |
|---|---|---|
| en hub | Horoscope 2027: Yearly Predictions for All 12 Signs | Rashifal 2027: Vedic Yearly Horoscope for All 12 Rashis |
| en sign | Aries Horoscope 2027: Yearly & Monthly Predictions | Mesha Rashifal 2027: Vedic Aries Yearly Horoscope |
| hi hub | होरोस्कोप 2027: सूर्य राशि का वार्षिक भविष्यफल (पश्चिमी) | राशिफल 2027: सभी 12 राशियों का वार्षिक भविष्यफल |
| hi sign | मेष होरोस्कोप 2027 (पश्चिमी): वार्षिक और मासिक | मेष राशिफल 2027: वार्षिक और मासिक राशिफल |
| bn hub | হরোস্কোপ ২০২৭: পাশ্চাত্য বার্ষিক ভবিষ্যৎ | রাশিফল ২০২৭: ১২ রাশির বার্ষিক রাশিফল |
| bn sign | মেষ হরোস্কোপ ২০২৭ (পাশ্চাত্য): বার্ষিক ও মাসিক | মেষ রাশিফল ২০২৭: বার্ষিক ও মাসিক রাশিফল |

Rule: in hi and bn the **Vedic** pages own "राशिफल / রাশিফল"; the Western ones say
होरोस्कोप / হরোস্কোপ + पश्चिमी / পাশ্চাত্য, so the two don't compete for the same query.
Titles ≤ 62 characters before the site name; descriptions 110–160 (authored per sign:
`signs.<slug>.<system>.meta`, so all 24 differ). `{year}` is written in the language's digits
(`2027`, `২০২৭`) by `yearlyFmt`.

### Structured data (`pageGraph` in `lib/seo.js`, page type `yearly`)

- Sign page: `WebPage` + `Article` (headline = title, `articleSection` = the hub name, `about` =
  the sign) + `FAQPage` (the 5 FAQs, `#faq`) + `BreadcrumbList`.
- Hub: `CollectionPage` with `mainEntity: ItemList` (the 12 sign pages of its system) +
  `FAQPage` + `BreadcrumbList`.
- Dates: `PAGES.yearly` (`published` = launch day; bump `modified` when texts change).

### Breadcrumbs

Home › Horoscope (`/horoscope`) › Horoscope 2027 | Rashifal 2027 › Aries 2027 | Mesha 2027.
Names from `ui.crumbHub` / `ui.crumbSign`.

### OG images

The existing static route (`app/og/[file]/route.js`, done): `/og/horoscope-2027.png`,
`/og/horoscope-2027-<slug>.png`, `/og/rashifal-2027.png`, `/og/rashifal-2027-<slug>.png`
(Latin text only, as the route's font has no Devanagari or Bengali: "Aries 2027 · Yearly
horoscope 2027", "Mesha 2027 · Vedic rashifal 2027").

### Sitemap

`app/sitemap.js` (done): both hubs and 24 sign pages per year, priority 0.9, **only for ready
languages** (`yearlyReady`).

### Internal links (builder)

| From | Link |
|---|---|
| Home | the New Year greeting (other session, `NEW_YEAR.href = '/horoscope/2027'`) and a "2027" card in the features row |
| `/signs/<slug>` year block (`YearBlock`) | "Your full 2027: month by month →" `/horoscope/2027/<slug>` |
| `/horoscope` (daily) | a one-line banner under the header → `/horoscope/2027` (with `?sign=` → that sign's page) |
| `/sky/<slug>` explainers | "What it means for your year" → the hub, and in "For each sign" each sign row → its yearly page |
| Footer | "Horoscope 2027" and "Rashifal 2027" |
| `/panchang`, `/kundli` | "Rashifal 2027 →" (Vedic hub) |
| Sign pages | the other system's page; the hub; the previous and next sign (ring order) |

## 4. Performance budget (Core Web Vitals)

- **SSG**, nothing at request time: the HTML is prerendered at build and served with Next's
  `Cache-Control: s-maxage=31536000` (measured on the skeleton with `next start`), so Vercel's
  edge keeps it until the next deployment; no `revalidate`, so no ISR writes.
- **JS**: sign pages add no JS of their own beyond the CTA island (`YearCta`, the same chunks as
  `MySignButton` and `SignReminder`; the reminder panel stays lazy) and `ShareBar`. Hub: the
  calculator island (`ZodiacFinder`, `WheelSky`, `YearReveal`: the same chunks as the home hero
  plus `YearReveal` ≤ 3 kB gzip).
- **Calculator data**: the 24 summary cards of the page's language are a prop of `YearReveal`
  (headline, 3 lines, best/pace indexes, 12 energies): budget **≤ 8 kB gzip** per language. No
  network call: the sign comes from `getZodiacSign()` on the device, the card from the prop.
- **HTML size** (measured on the skeleton: the document shell is ~111 kB raw / the 404 page):
  sign page budget **≤ 45 kB gzip in en, ≤ 60 kB gzip in hi/bn** (text ~3,500 words; the RSC
  payload repeats it once). Hub ≤ 50 / 65 kB gzip. `tests/e2e/smoke.cjs` should assert it.
- **No layout shift**: the energy strip is fixed-size CSS (cells scale inside a fixed box); the
  result card slot has its height before paint; the month chip bar is `position: sticky` with a
  reserved height; fonts as elsewhere. `<details>` only for the fact lists (their closed height is fixed).
- **LCP** is the H1 text (hub: the hero text, the wheel is below it on phones, as on home).

## 5. System design

- **Build time only**: `lib/yearly/facts.js` scans the year once per system (~0.2 s each,
  memoised per build worker); `planSign` and `composeSign` are pure. 78 pages.
- **Zero database per view** (docs/PUSH.md "Sleep gate"): the pages never touch Neon; the
  only requests they make are the existing ones (analytics beacon, the sign panel if used).
- **Deterministic**: every choice is seeded by `year|system|slug` (+ month and pool key)
  through `hashString` (`lib/seed.js`), never by language or date of build, so en, hi and bn
  show the same month structure, the same paragraph picks (by key), the same best months; a
  rebuild gives byte-identical pages.
- **Content independence**: the plan is language-neutral; a text missing in one language shows
  a visible `⟨key⟩` marker on that language's (noindex) page, never another language's text.
- **Analytics** (`track()`, batched with the visit's other counts, so no extra database wake of
  their own): `yearly_reveal` (`<slug>-<western|vedic>`), `yearly_open` (the card's link, by
  slug), `yearly_cta` (`save|install|signin|remind`), `yearly_switch` (system link). Add them
  to `EVENTS` in `lib/growth/server.js` with a comment. At most 2–3 per visit.
- **Caching**: static pages as above; OG PNGs are static (`force-static`). The service worker
  caches visited yearly pages like other pages (no precache: 78 pages × 3 languages is too much).

## 6. Data layer: `lib/yearly/facts.js` (done)

- `skyYear(year, system)`: noon-IST day scan with 200 days of padding, then bisection to the
  second for every **ingress** (`{ body, from, to, at, date, retro, nearMidnight? }`) and
  **station** (`{ body, type: retro|direct, at, date, sign }`); **retrograde windows**
  (`{ body, from, to, sign, endSign }`); **eclipses** (`lib/astro eclipses()`; sign of the Sun for
  solar, the Moon for lunar, in that zodiac); **the Sun per month** (Western: the sign on the 1st;
  Vedic: the sign entered that month, the Sankranti; either way 12 different signs a year);
  **segments** per body.
- Bodies: Western Sun, Mercury, Venus, Mars, Jupiter, Saturn (tropical). Vedic the same plus
  **Rahu and Ketu, mean nodes** (`lib/astro tropical('Rahu')`), sidereal with the Lahiri ayanamsa
  of `lib/astro`.
- `signYear(year, system, slug)`: whole-sign houses from the sign (`houseOf` of
  `lib/kit/compose.js`), per month: `sun { house, firstHouse, ingress }`, `stay[body] { main,
  start, end, days }`, `ingresses`, `stations`, `retro`, `eclipses` with houses, `score`,
  `energy` (1–5), `tone` (ease | steady | focus); per year: `best` (3), `pace` (2), `energy[12]`,
  `glance` (Jupiter, Saturn, Rahu, Ketu segments with houses), `yearHouses` (longest stay),
  `keyDates` (with `sky` = explainer slug or null).
- **Energy**: for each body, its share of the month's days in a supportive house
  (`GOOD_HOUSES` of `lib/cosmic/data.js`, the classical gochar table the kit uses) counts
  `+weight`, elsewhere `−weight` (weights: Sun 1, Mercury 0.6, Venus 0.8, Mars 1, Jupiter 1.6,
  Saturn 1.4, Rahu 0.8, Ketu 0.5); minus retrograde days (Mercury 0.5, Venus 0.6, Mars 0.8 ×
  share of the month), a Mars station 0.5, an eclipse 1 in the 1st, 7th or 8th house, else 0.4.
  The 12 scores are then **ranked within the sign's own year** into the bands
  `[1,1,2,2,3,3,3,3,4,4,5,5]`: every strip has a shape, and the copy says "relative to your own
  year" (a "Focus" month is not a bad month, it asks for more care than the others).
  Tone: 4–5 ease, 3 steady, 1–2 focus. Best = the 3 highest, pace = the 2 lowest.
- **Ayanamsa and accuracy**: `lib/astro` uses the true Lahiri ayanamsa of the Swiss Ephemeris
  (SE_SIDM_LAHIRI, to 0.25″; `lib/astro/ayanamsa.js` has the mean part, shared with the client)
  and apparent tropical longitudes of the true ecliptic and equinox of date, as the Swiss
  Ephemeris gives by default. Planet positions are astronomy-engine's, whose VSOP87 series are
  truncated at ~1e-5 rad: that left Saturn up to 13″ and Jupiter up to 10″ off the JPL ephemeris
  (DE431) and Saturn's 2027 ingresses 35 minutes late and 53 minutes early. `lib/astro/vsopOuter.js`
  (generated by `tools/vsop-outer.mjs`) adds the 520 missing VSOP87B terms of Jupiter and Saturn
  down to 2e-7 rad; measured against the Swiss Ephemeris (pyswisseph 2.10, DE431 files) over
  1900–2100 the apparent longitudes are now within about 2″ (Saturn 2.3″, Jupiter 2.0″, both at
  solar conjunction; under 1.6″ more than 10° from the Sun; rms 0.4″), and their sidereal
  ingresses 1950–2050 within a median 1.2 / 0.3 minutes (max 10 / 3 minutes, near stations).
  Sun within 2.6″ to 2075 (up to 6.4″ in 2075–2100, where the two libraries' ΔT differ), Mars
  within 13″ (2″ rms, worst at close approach; its ingresses are mostly within 2 minutes but up
  to half an hour near a station, all 2027 ones within a minute); the remaining differences are
  astronomy-engine's own truncation (Earth, Mars) and light bending near the Sun, which the
  Swiss Ephemeris applies (up to about 2″ for a planet next to it) and `lib/astro` does not. So all
  2027 Vedic ingresses land within a few minutes of it (Saturn 05:28 IST 3 June and 07:12 IST
  20 October, as the Swiss Ephemeris). Panchangs still differ among themselves by a
  few minutes, which at month granularity only matters when a Vedic ingress falls within minutes
  of midnight IST: `skyYear` flags those (`nearMidnight`, printed by the tool). In 2027 there are
  two: Jupiter back into Karka at 01:32 IST on 25 January and Mars back into Karka at 00:14 IST
  on 10 March (both slow, near a station). Mercury into Vrishchika is at 00:30 IST on 26 November.
  Saturn turns retrograde at 23:26 IST on 9 August (the Swiss Ephemeris: 23:35), close to midnight;
  a station's minute is loosely defined, so the day is the one to trust.
  The Vedic method note says dates are India time and may differ by a day from printed panchangs.
- Tests: `tests/unit/yearly-facts.test.mjs` (Mercury stations, the February eclipses and Makar
  Sankranti against `lib/sky/explainers.js`; slow-planet signs; 12 Sun houses; full energy scale).
- Print it: `node --import ./tests/alias.mjs tools/yearly-facts.mjs [year] [western|vedic|all] [slug] [--sky] [--json]`.

## 7. Composition: `lib/yearly/compose.js` (done, builder may tune)

`planSign(signYear)` → per month:

- **title** `month.title[sunHouse][v]` (2 variants), **intro** `month.intro[sunHouse][v]` (3
  variants). Variants **rotate by the sign's index** (`v = (hash(year|system|key) + signIndex +
  uses) % n`), so across a system's 12 pages each variant of a house text is used equally often
  (intro and lean: exactly 4 pages each; tested: no intro or lean sentence on more than 4 of the
  12 pages, no gentle line on more than 7, no paragraph sentence on more than 7).
- **Two paragraphs** (`planet[Body][house][v]` or, for Rahu, `nodes[rahuHouse][v]`), picked by
  score: a Jupiter / Saturn / Rahu ingress 10, a Jupiter or Saturn station 8, a Mars ingress 7,
  a slow body not mentioned for 3 months (in Jan, Apr, Jul, Oct, or its first mention) 6, Venus
  4 (+0.5 in a supportive house), Mercury 3.5 (+1 while retrograde), Mars 3 (+1.5 while
  retrograde); −5 if the same body-in-house was a paragraph last month; a body-in-house already
  used twice on the page is excluded (each has two variants, used in turn: **no paragraph text
  ever repeats on a page**, tested); two different bodies per month.
- **Moving backward** (`back[Mars|Jupiter|Saturn][v]`, house-neutral with `{house_o}`/`{area}`): a
  retrograde re-entry (Western Mars back into Leo 21 Feb; Vedic Jupiter back into Karka 25 Jan,
  Mars into Karka 10 Mar, Saturn into Meena 20 Oct) and Mars retrograde at mid-month use these
  instead of the forward texts ("adding fire …"), while variants last (Mars 3, Jupiter and
  Saturn 2 per page); tested.
- **Event lines**: every station (`station[Body][retro|direct][v]`, then `stationMore[type]` for
  a body's third: October's Mercury; each followed by `stationHouse[house][type][hv]`) and eclipse (`eclipse[solar|lunar][house]`, then
  `eclipseMore[type]` for a second in the same house: Vedic Makara, 17 Aug). Past those the
  event is left out of the story (its fact line is in the list below). Tested: no event line
  equals a fact line, no sentence repeats anywhere on a page (headline, summary, themes, FAQ
  and months).
- **Lean into** `month.lean[sunHouse][v]` (3 variants); **go gently with** (3 variants) `month.gentle[h][v]`, where h is the
  first house, not the Sun's and not yet used twice on the page, of: Mars, Saturn or (Vedic) Rahu
  when outside their supportive houses, a retrograde body's house, the 12th, the 8th, then the
  others in turn (**no gentle bullet repeats on a page**, tested).
- **Facts** ("In the sky"): the slow bodies' houses on the 1st, then every Sun shift, ingress
  (forward / backwards / Rahu-Ketu), station and eclipse, by date.

`composeSign(sy, plan, text, fmt)` fills it (`fill()` leaves unknown `{x}` visible), with
`yearlyFmt(locale, year)` (Intl: `en-IN`, `hi-IN`, `bn-IN`; dates "9 Feb" / "9 फ़र" / "৯ ফেব্রু"
(hi and bn: fixed short forms, not ICU's "फ़र॰" / "ফেব্রুঃ"); Hindi fact lines are tense-free
("गुरु का कन्या में प्रवेश"), since the pages stay up all year;
month names; numbers in the language's digits; lists with `ui.listAnd`). `composeCard` makes
the hub card / calculator result; `composeSky` the hub's sign-free event list.

Variety across 24 pages × 12 months: the 576 paragraph slots draw from 144 planet and node
texts × 2 variants in seeded order, with 36 intros and 24 titles keyed by the Sun's house (12
different per page), 22 station sentences and 72 station-house sentences, 24 eclipse lines, 48 bullets; the authored per-sign
summary and themes (24 × ~230 words per language) carry the page's own voice. Two signs never
share a month's combination of (Sun house, paragraph bodies and houses, events).

## 8. Content architecture (writers, in parallel)

### Files and ownership

| File | Owner |
|---|---|
| `content/yearly/en.js` | English writer |
| `content/yearly/hi.js` | Hindi writer |
| `content/yearly/bn.js` | Bengali writer |
| `content/yearly/schema.js`, `lib/yearly/*`, `tools/yearly-*`, `tests/unit/yearly-*` | architect (changes through the integrator) |
| everything else (routes, components, CSS, messages, links, push) | engine and pages builder |

A writer edits **only their own file**. If a key seems missing or a bound wrong, they write it
down in their report; the integrator changes `schema.js` and tells all three.

### The exact schema

`content/yearly/schema.js` is the contract (891 texts per language). List every key with its
bounds and placeholders: `node --import ./tests/alias.mjs tools/yearly-skeleton.mjs --keys [prefix]`.
Shape and word targets (English words; hi ×0.8–1.45, bn ×0.7–1.3 of these bounds):

| Key | Count | Length | Notes |
|---|---|---|---|
| `meta.hubTitle.{western,vedic}` | 2 | 20–62 chars, needs `{year}` | search phrase first |
| `meta.hubDescription.{system}` | 2 | 100–160 chars | |
| `meta.signTitle.{system}` | 2 | 20–62 chars, `{sign}` `{year}` | `{alias}` for "Vedic Aries" |
| `meta.shareText.{system}` | 2 | 20–120 chars | |
| `names.planet.{system}.{Body}.{n,g}` | 2×8 | label | nominative, genitive |
| `names.sign.{system}.{slug}.{n,g,l}` | 2×12 | label | nominative, genitive, locative |
| `names.house.{1..12}.{n,o}` | 12 | label | ordinal plain / oblique |
| `names.area.{1..12}` | 12 | 1–6 words | life area after "house of" |
| `names.system.{system}` | 2 | label | "Western (tropical)" / "Vedic (sidereal)" |
| `signs.{slug}.{system}.headline` | 24 | 6–14 words, ≤ 90 chars | |
| `signs.{slug}.{system}.summary[3]` | 72 | 12–28 words each | about / opportunity / lesson |
| `signs.{slug}.{system}.{love,work,wellbeing}` | 72 | 40–75 words each | non-advisory |
| `signs.{slug}.{system}.meta` | 24 | 110–160 chars | meta description |
| `hub.{system}.intro[2]` | 4 | 45–95 words | |
| `hub.{system}.sky[3]` | 6 | 40–80 words | Jupiter / Saturn / eclipses+Mercury (W) or Rahu-Ketu+eclipses (V) |
| `hub.{system}.faq[5]` | 10 pairs | q 4–18, a 25–80 words | |
| `month.title.{h}[2]` | 24 | 2–7 words | by the Sun's house |
| `month.intro.{h}[3]` | 36 | 28–55 words | the Sun in house h |
| `month.lean.{h}[2]`, `month.gentle.{h}[2]` | 48 | 4–14 words | one bullet |
| `planet.{Mercury,Venus,Mars,Jupiter,Saturn}.{h}[2]` | 120 | 28–58 words | the month paragraphs |
| `nodes.{h}[2]` | 24 | 30–62 words | Rahu in h, Ketu in h+6 (Vedic) |
| `station.{Body}.{retro,direct}[2]`, `stationMore.{retro,direct}` | 22 | 8–18 words, one bare sentence (body, date, house), needs `{date}` `{house_o}` | `{area}` optional; no meaning clause |
| `stationHouse.{h}.{retro,direct}[3]` | 72 | 8–24 words, one sentence, no placeholders | the turn in house h, any body (talks, messages, plans of the house) |
| `eclipse.{solar,lunar}.{h}` | 24 | 16–38 words, needs `{date}` | `{kind}` optional |
| `faq.{system}[5]` | 10 pairs | q 4–18 (needs `{sign}`), a 25–85 | [0] the year [1] best [2] pace [3] Mercury retrograde [4] W: Western or Vedic? / V: Moon or Sun sign? |
| `fact.*` | 15 | short templates | the "In the sky" and key-date lines |
| `ui.*` | 73 | labels | see the tool's `--keys ui` |

About **17,000 words per language** (the per-sign texts ~5,500, planet and node paragraphs ~6,500).

### Placeholders and grammar

Placeholders are `{name}`; grammatical forms are separate names, filled from the language's own
`names.*` tables, so no code ever inflects a word:

| Placeholder | Filled with | en | hi | bn |
|---|---|---|---|---|
| `{sign}` `{sign_g}` `{sign_l}` | `names.sign.<system>.<slug>.n/g/l` | Aries / Aries's / in Aries | मेष / मेष का / मेष में | মেষ / মেষের / মেষে |
| `{alias}` | the other system's `.n` | Mesha (on Western) | मेष | মেষ |
| `{planet}` `{planet_g}` | `names.planet.<system>.<Body>.n/g` | Jupiter / Jupiter's | गुरु (Vedic) or बृहस्पति (Western) / गुरु का | বৃহস্পতি / বৃহস্পতির |
| `{house}` `{house_o}` | `names.house.<n>.n/o` | 5th / 5th | पाँचवाँ / पाँचवें (before भाव में) | পঞ্চম / পঞ্চম |
| `{area}` | `names.area.<n>` | creativity and joy | रचनात्मकता और आनंद | সৃজনশীলতা ও আনন্দ |
| `{date}` `{from}` `{to}` | Intl date | 9 Feb | 9 फ़र॰ | ৯ ফেব |
| `{month}` `{year}` `{count}` | Intl | January, 2027 | जनवरी, 2027 | জানুয়ারি, ২০২৭ |
| `{kind}` | `ui.eclipseKind.*` | total | पूर्ण | পূর্ণগ্রাস |
| `{best}` `{pace}` `{mercury}` | formatted lists (`ui.listAnd`) | January, May and June | जनवरी, मई और जून | জানুয়ারি, মে ও জুন |
| `{jupiter_o}` `{jupiter_area}` … | the body's longest-stay house (FAQ answers) | | | |
| `{title}` | the month title (only in `ui.monthHeading`) | | | |
| `{system}` | `names.system.*` | | | |

- **Hindi**: postpositions are separate words, so write them in the template ("`{date}` को
  `{planet}` `{sign_l}` प्रवेश करेंगे, जो आपका `{house}` भाव है"); use the honorific plural for
  all grahas (करेंगे, रहेंगे), which also avoids gender agreement; use `{house_o}` before a
  postposition ("`{house_o}` भाव में"). Vedic planet names: सूर्य, चंद्र, मंगल, बुध, गुरु (or
  बृहस्पति), शुक्र, शनि, राहु, केतु (as `messages/hi.json astro.planets`); Western: the same
  words with बृहस्पति (as `terms.planets`). Keep Latin digits (2027), as the site does in Hindi.
- **Bengali**: case endings are suffixes, hence `_g` (শনির, বৃহস্পতির, রাহুর, সূর্যের) and
  `_l` (মেষে, বৃষে, মিথুনে, কর্কটে …); verbs are genderless (প্রবেশ করবে). Bengali digits come from
  Intl (২০২৭); never type Latin digits in bn text.
- **English**: `{sign_g}` is "Aries's" or "Aries'" (writer's choice, consistent); ordinals "5th".

### Tone (all languages; as `content/horoscope` and `content/kit`)

Reflective, warm, practical. Tendencies, never certainties ("may", "tends to", "a good time
to"). Never fatalistic, fearful or guaranteed. No medical, legal or financial advice (no
"invest now", no diagnoses, no "see a doctor" as a forecast; a gentle "rest" or "routine" is
fine). No luck promises (the word "luck" is banned in English; hi/bn avoid सौभाग्य / সৌভাগ্য).
Inclusive: no assumptions about gender, relationship status ("close relationships", "people
you love", "a partner, if you have one"), job type ("your work, paid or not", "projects"),
religion (no temples, gods, prayers as instructions; Vedic pages may name traditions as
traditions). Grade 7–8 reading level: short sentences, common words, one idea per sentence.
Authored per-sign texts never name months or dates (the page prints them from the facts); they
may name planets and houses and must match `tools/yearly-facts.mjs`. The validator bans a
phrase list per language (`BANNED` in `schema.js`, matched at word starts); writers may add,
never remove.

### Readiness flow

1. Each file starts with every key and `export const READY = false`.
2. While `READY` is false the validator (`npm test`) checks every text already written
   (placeholders, lengths, banned phrases, duplicates) and reports how many are empty.
3. Set `READY = true` when done: then every text must be filled, and the language goes live
   (indexable, in the sitemap and in hreflang) on the next build.

## 9. English reference sample (Aries, Western, January and August)

Facts (from the tool): Saturn in the 1st house all year; Jupiter in the 5th until 25 July, then
the 6th. January: ease (5/5), the Sun in the 10th house, Mars retrograde from 10 January in the
6th. August: focus (1/5), the Sun in the 5th, a total solar eclipse on 2 August in the 5th,
Saturn retrograde on 9 August in the 1st, a penumbral lunar eclipse on 17 August in the 11th.
Best months January, May, June; pace yourself August, October.

Shown **filled in**: in the file, dates, houses and areas are placeholders, e.g.
`station.Mars.retro[0]` = "Mars turns retrograde on {date} in your {house_o} house of {area}.",
`fact.ingress` = "{date}: {planet} enters {sign}, your {house_o} house". Pool texts
(`month.*`, `planet.*`, `eclipse.*`) must read right for every sign, so they never name one.

**Per-sign texts** (`signs.aries.western`):

- headline: "A year of patient self-building, with room to play"
- summary:
  1. "Saturn stays in your sign all year, asking you to shape who you are becoming one steady habit at a time."
  2. "For the first part of the year, Jupiter in your 5th house warms creativity, play and the things you make for joy."
  3. "Later on, Jupiter moves to your 6th house, and the year grows quietly through useful skills and calmer routines."
- love: "With Jupiter in your 5th house for the first part of the year, affection tends to feel lighter and more playful. Notice what makes you laugh with the people close to you, and make room for it. Saturn in your sign may make you more reserved at times; saying plainly what you need keeps closeness honest and easy."
- work: "Saturn in your 1st house rewards showing up the same way, day after day. Projects you build slowly this year tend to last. Later on, Jupiter in your 6th house favours tidy systems, useful skills and doing a task well. Keeping a simple note of what comes in and goes out can make everyday choices feel calmer."
- wellbeing: "This is a year to treat your energy as something you budget kindly. Saturn in your sign can make tiredness easier to notice, and that is useful information. Regular sleep, time outdoors and a routine you actually enjoy may help more than big resolutions. When Jupiter reaches your 6th house, small daily habits tend to stick."
- meta: "Aries horoscope 2027: Saturn in your sign builds patience while Jupiter warms creativity and play. Month-by-month forecast, best months and key dates."

**January 2027** (tone Ease: "One of the smoother stretches of your year")

- title `month.title.10`: "Steady Steps Forward"
- intro `month.intro.10`: "The Sun moves through your 10th house, the part of the chart linked with your aims and how you show up in the wider world. It is a natural time to look at where you want to go this year and to take one visible step towards it."
- `planet.Jupiter.5`: "Jupiter in your 5th house keeps a warm light on creativity, play and the things you love doing for their own sake. A hobby, a creative project or simply more time for fun can feel especially rewarding now. The joy you make room for tends to grow."
- `planet.Saturn.1`: "Saturn in your own sign asks for patience with yourself. You may feel more serious, or more aware of your limits. That is not a wall but a blueprint: small commitments you keep now tend to become the backbone of your year."
- `station.Mars.retro` + `stationHouse.6.retro`: "On 10 Jan, in your 6th house of daily work and routines, Mars begins a retrograde. Daily routines may wobble a little, so rebuild them gently and double-check schedules, lists and small tasks."
- Lean into (`month.lean.10`): "One clear goal, shared with someone who cheers you on"
- Go gently with (`month.gentle.1`): "Being harder on yourself than you would be on a friend"
- In the sky: "Jupiter in your 5th house (creativity and joy)" · "Saturn in your 1st house (self and fresh starts)" · "7 Jan: Venus enters Sagittarius, your 9th house" · "10 Jan: Mars turns retrograde in your 6th house" · "13 Jan: Mercury enters Aquarius, your 11th house" · "20 Jan: the Sun moves into your 11th house (friends and hopes)"

**August 2027** (tone Focus: "A month that asks for more care than most")

- title `month.title.5`: "Create, Then Pause"
- intro `month.intro.5`: "The Sun lights up your 5th house of creativity, play and self-expression. It is a month to follow what genuinely interests you and to share it, whether that is a project, a skill or simply more laughter with people you enjoy."
- `planet.Venus.5`: "Venus joins the Sun in your 5th house, softening the mood and making room for warmth and appreciation. Creative work, time with people you enjoy and small kindnesses tend to feel natural and rewarding, even on busy days."
- `planet.Mercury.6`: "Mercury moves through your 6th house, a handy time for sorting lists, fixing small problems and improving how your days run. A little planning now can save effort later in the season."
- `eclipse.solar.5`: "A total solar eclipse on 2 Aug falls in your 5th house. Eclipses often shift attention quickly; notice what you feel drawn to create or let go of, and give it time before acting."
- `station.Saturn.retro` + `stationHouse.1.retro`: "On 9 Aug, in your 1st house of self and fresh starts, Saturn begins its yearly retrograde. Notice how you come across to others now; small changes in how you present yourself can be tried quietly first."
- `eclipse.lunar.11`: "A penumbral lunar eclipse on 17 Aug touches your 11th house of friendships and hopes. It can show which connections and goals still feel like yours."
- Lean into (`month.lean.5`): "Making something just because you enjoy it"
- Go gently with (`month.gentle.7`): "Reading every pause in a close relationship as a problem"

Length and voice: 35–55-word paragraphs, second person, present tense, "may / tends to / a
good time to", one concrete everyday example per paragraph, no advice on money, health or law.

## 10. Push: "your month ahead" (designed, builder implements)

What the existing sign push sends (migration `009_sign_push.sql`, docs/PUSH.md "Sign
reminders"): `push_subscriptions.sign` (one of the 12 slugs) and two reminder rows, the
**morning** (05:00–11:00) with the day's colour, number and a "do", and the **sky** alert. No
system (Western/Vedic) is stored: the stored sign is the sun sign the pages and the kit use.

**Design, no migration, no new database wake**: on the device's **local day 1** of a month, a
sign subscriber's morning body becomes that month's line from the yearly plan:

- title `reminders.month.title` "{sign}: your {month} ahead"; body = `month.title` of that
  month, then " · Lean into: " + `month.lean` if the whole stays ≤ 110 characters
  (`SIGN_LINE_MAX`), else the title alone; composed by a new `composeSignMonth(slug, locale, tz,
  nowMs)` in `lib/push/signText.js` from `signYear(year, 'western', slug)` + `planSign` + the
  language's `content/yearly` (Western: the stored sign is the tropical sun sign); any error →
  the normal morning line.
- link: `/<locale>/horoscope/<year>/<slug>?source=push-month#mNN` (the `source` is counted by
  the existing `trackVisit`).
- cooling tier (mornings on even day numbers only): if day 1 is not a morning day for the
  device, use day 2 (pure: `morningDay()` of day 1 is known at send time).
- It is the same `morning` reminder, already due and already claimed: no new kind, no new row,
  no change to caps, tiers, TTL or topic, no extra query, no `scheduleChanged()`. The sleep gate
  is untouched. Only when the yearly language is ready (`yearlyReady(locale)`), else the normal line.
- Not covered: Vedic subscribers get the Western month (no system is stored; a `system` column
  would need a migration: left out on purpose).

## 11. The computed 2027 sky (`tools/yearly-facts.mjs`)

### Sign-independent

**Western (tropical)**: Jupiter Leo to 25 Jul, then Virgo (direct 13 Apr after the retrograde
from 13 Dec 2026). Saturn Aries all year (retrograde 9 Aug – 24 Dec). Mars retrograde 10 Jan – 1 Apr
(Virgo → Leo, backwards into Leo 21 Feb), Virgo again 14 May, Libra 15 Jul, Scorpio 2 Sep,
Sagittarius 16 Oct, Capricorn 26 Nov. Mercury retrograde 9 Feb – 3 Mar (Pisces → Aquarius),
10 Jun – 5 Jul (Cancer → Gemini), 7 – 28 Oct (Scorpio → Libra). No Venus retrograde in 2027.
Eclipses: annular solar 6 Feb (Aquarius), penumbral lunar 21 Feb (Virgo), penumbral lunar 18 Jul
(Capricorn), **total solar 2 Aug (Leo)**, penumbral lunar 17 Aug (Aquarius). The Sun changes sign
on 20 Jan, 19 Feb, 21 Mar, 20 Apr, 21 May, 21 Jun, 23 Jul, 23 Aug, 23 Sep, 23 Oct, 22 Nov, 22 Dec.

**Vedic (sidereal, Lahiri)**: Jupiter Simha to 24 Jan, back into Karka 25 Jan (retrograde, direct
13 Apr), Simha again 26 Jun, Kanya 26 Nov. Saturn Meena to 2 Jun, **Mesha 3 Jun**, back into Meena
20 Oct (retrograde 9 Aug – 24 Dec). **Rahu Makara and Ketu Karka all year.** Mars retrograde
10 Jan – 1 Apr (Simha → Karka), Simha 26 Apr, Kanya 5 Jul, Tula 24 Aug, Vrishchika 8 Oct, Dhanu 18 Nov,
Makara 27 Dec. Mercury retrograde as above (Kumbha → Makara; Mithuna; Tula → Kanya). Eclipses:
solar 6 Feb (Makara), lunar 21 Feb (Simha), lunar 18 Jul (Makara), total solar 2 Aug (Karka),
lunar 17 Aug (Makara). Sankrantis on 14 Jan (Makara), 13 Feb, 15 Mar, 14 Apr, 15 May, 15 Jun,
17 Jul, 17 Aug, 17 Sep, 18 Oct, 17 Nov, 16 Dec. Two ingresses near midnight (Jupiter → Karka
25 Jan 01:32 IST, Mars → Karka 10 Mar 00:14 IST).

### Two signs, both systems (tool output)

Columns: month, the Sun's house, tone, energy (score), each body's house on the 1st → last day
(Su Me Ve Ma Ju Sa, Vedic + Ra), then the month's changes.

```
── Aries (aries) · western ──
  Year houses (longest stay): Jupiter 5th, Saturn 1st
    Jupiter  5th 1 Jan–25 Jul | 6th 26 Jul–31 Dec
    Saturn   1st 1 Jan–31 Dec
  Energy: Jan 5 Feb 3 Mar 3 Apr 3 May 4 Jun 5 Jul 4 Aug 1 Sep 2 Oct 1 Nov 3 Dec 2
  Best: Jan, Jun, May · Pace yourself: Aug, Oct
  Jan  Sun 10th ease   e5 ( 2.56)  Su10→11 Me10→11 Ve8→9 Ma6 Ju5 Sa1  · Sun→11th 20 Jan; Venus→9th 7 Jan; Mercury→11th 13 Jan; Mars retro 10 Jan (6th)
  Feb  Sun 11th steady e3 (-1.75)  Su11→12 Me12→11 Ve9→10 Ma6→5 Ju5 Sa1  · Sun→12th 19 Feb; Mercury→12th 1 Feb; Venus→10th 3 Feb; Mercury→11th 18 Feb (Rx); Mars→5th 21 Feb (Rx); Mercury retro 9 Feb (12th); solar eclipse 6 Feb (11th); lunar eclipse 21 Feb (6th)
  Mar  Sun 12th steady e3 (-1.80)  Su12→1 Me11→12 Ve10→12 Ma5 Ju5 Sa1  · Sun→1st 21 Mar; Venus→11th 1 Mar; Mercury→12th 18 Mar; Venus→12th 26 Mar; Mercury direct 3 Mar (11th)
  Apr  Sun 1st  steady e3 (-1.89)  Su1→2 Me12→2 Ve12→1 Ma5 Ju5 Sa1  · Sun→2nd 20 Apr; Mercury→1st 9 Apr; Venus→1st 20 Apr; Mercury→2nd 25 Apr; Mars direct 1 Apr (5th); Jupiter direct 13 Apr (5th)
  May  Sun 2nd  ease   e4 ( 0.63)  Su2→3 Me2→4 Ve1→2 Ma5→6 Ju5 Sa1  · Sun→3rd 21 May; Mercury→3rd 9 May; Venus→2nd 15 May; Mars→6th 14 May; Mercury→4th 28 May
  Jun  Sun 3rd  ease   e5 ( 2.51)  Su3→4 Me4→3 Ve2→3 Ma6 Ju5 Sa1  · Sun→4th 21 Jun; Venus→3rd 8 Jun; Mercury→3rd 26 Jun (Rx); Mercury retro 10 Jun (4th)
  Jul  Sun 4th  ease   e4 (-1.04)  Su4→5 Me3→4 Ve3→5 Ma6→7 Ju5→6 Sa1  · Sun→5th 23 Jul; Venus→4th 3 Jul; Mercury→4th 12 Jul; Mars→7th 15 Jul; Jupiter→6th 26 Jul; Venus→5th 27 Jul; Mercury direct 5 Jul (3rd); lunar eclipse 18 Jul (10th)
  Aug  Sun 5th  focus  e1 (-4.99)  Su5→6 Me4→6 Ve5→6 Ma7 Ju6 Sa1  · Sun→6th 23 Aug; Mercury→5th 2 Aug; Mercury→6th 17 Aug; Venus→6th 21 Aug; Saturn retro 9 Aug (1st); solar eclipse 2 Aug (5th); lunar eclipse 17 Aug (11th)
  Sep  Sun 6th  focus  e2 (-4.69)  Su6→7 Me6→8 Ve6→7 Ma7→8 Ju6 Sa1  · Sun→7th 23 Sep; Mars→8th 2 Sep; Mercury→7th 3 Sep; Venus→7th 14 Sep; Mercury→8th 27 Sep
  Oct  Sun 7th  focus  e1 (-4.88)  Su7→8 Me8→7 Ve7→8 Ma8→9 Ju6 Sa1  · Sun→8th 23 Oct; Venus→8th 8 Oct; Mars→9th 16 Oct; Mercury→7th 16 Oct (Rx); Mercury retro 7 Oct (8th); Mercury direct 28 Oct (7th)
  Nov  Sun 8th  steady e3 (-4.27)  Su8→9 Me7→9 Ve8→10 Ma9→10 Ju6 Sa1  · Sun→9th 22 Nov; Venus→9th 1 Nov; Mercury→8th 10 Nov; Venus→10th 25 Nov; Mars→10th 26 Nov; Mercury→9th 29 Nov
  Dec  Sun 9th  focus  e2 (-4.63)  Su9→10 Me9→10 Ve10→11 Ma10 Ju6 Sa1  · Sun→10th 22 Dec; Mercury→10th 18 Dec; Venus→11th 20 Dec; Saturn direct 24 Dec (1st)
  Key dates: 10 Jan Mars retro; 6 Feb solar eclipse [/sky/lunar-eclipse-february-2027]; 9 Feb Mercury retro [/sky/mercury-retrograde-february-2027]; 21 Feb lunar eclipse [/sky/lunar-eclipse-february-2027]; 3 Mar Mercury direct [/sky/mercury-retrograde-february-2027]; 1 Apr Mars direct; 13 Apr Jupiter direct; 10 Jun Mercury retro; 5 Jul Mercury direct; 18 Jul lunar eclipse; 26 Jul Jupiter→6th; 2 Aug solar eclipse; 9 Aug Saturn retro; 17 Aug lunar eclipse; 7 Oct Mercury retro; 28 Oct Mercury direct; 24 Dec Saturn direct
── Mesha (aries) · vedic ──
  Year houses (longest stay): Jupiter 5th, Saturn 12th, Rahu 10th
    Jupiter  5th 1 Jan–24 Jan | 4th 25 Jan–25 Jun | 5th 26 Jun–26 Nov | 6th 27 Nov–31 Dec
    Saturn   12th 1 Jan–2 Jun | 1st 3 Jun–19 Oct | 12th 20 Oct–31 Dec
    Rahu     10th 1 Jan–31 Dec
    Ketu     4th 1 Jan–31 Dec
  Energy: Jan 4 Feb 3 Mar 2 Apr 1 May 2 Jun 3 Jul 5 Aug 5 Sep 4 Oct 3 Nov 3 Dec 1
  Best: Jul, Aug, Sep · Pace yourself: Dec, Apr
  Jan  Sun 10th ease   e4 (-2.77)  Su9→10 Me9→11 Ve7→9 Ma5 Ju5→4 Sa12 Ra10  · Sun→10th 14 Jan; Venus→8th 1 Jan; Mercury→10th 10 Jan; Jupiter→4th 25 Jan (Rx); Mercury→11th 28 Jan; Venus→9th 29 Jan; Mars retro 10 Jan (5th)
  Feb  Sun 11th steady e3 (-5.07)  Su10→11 Me11→10 Ve9→10 Ma5 Ju4 Sa12 Ra10  · Sun→11th 13 Feb; Mercury→10th 24 Feb (Rx); Venus→10th 24 Feb; Mercury retro 9 Feb (11th); solar eclipse 6 Feb (10th); lunar eclipse 21 Feb (5th)
  Mar  Sun 12th focus  e2 (-5.93)  Su11→12 Me10→11 Ve10→11 Ma5→4 Ju4 Sa12 Ra10  · Sun→12th 15 Mar; Mars→4th 10 Mar (Rx); Mercury→11th 12 Mar; Venus→11th 21 Mar; Mercury direct 3 Mar (10th)
  Apr  Sun 1st  focus  e1 (-6.43)  Su12→1 Me11→1 Ve11→12 Ma4→5 Ju4 Sa12 Ra10  · Sun→1st 14 Apr; Mercury→12th 5 Apr; Venus→12th 15 Apr; Mercury→1st 22 Apr; Mars→5th 26 Apr; Mars direct 1 Apr (4th); Jupiter direct 13 Apr (4th)
  May  Sun 2nd  focus  e2 (-5.44)  Su1→2 Me1→3 Ve12→1 Ma5 Ju4 Sa12 Ra10  · Sun→2nd 15 May; Mercury→2nd 6 May; Venus→1st 10 May; Mercury→3rd 23 May
  Jun  Sun 3rd  steady e3 (-4.90)  Su2→3 Me3 Ve1→3 Ma5 Ju4→5 Sa12→1 Ra10  · Sun→3rd 15 Jun; Saturn→1st 3 Jun; Venus→2nd 4 Jun; Jupiter→5th 26 Jun; Venus→3rd 28 Jun; Mercury retro 10 Jun (3rd)
  Jul  Sun 4th  ease   e5 (-0.55)  Su3→4 Me3→4 Ve3→4 Ma5→6 Ju5 Sa1 Ra10  · Sun→4th 17 Jul; Mars→6th 5 Jul; Venus→4th 23 Jul; Mercury→4th 30 Jul; Mercury direct 5 Jul (3rd); lunar eclipse 18 Jul (10th)
  Aug  Sun 5th  ease   e5 (-1.67)  Su4→5 Me4→6 Ve4→5 Ma6→7 Ju5 Sa1 Ra10  · Sun→5th 17 Aug; Mercury→5th 14 Aug; Venus→5th 16 Aug; Mars→7th 24 Aug; Mercury→6th 31 Aug; Saturn retro 9 Aug (1st); solar eclipse 2 Aug (4th); lunar eclipse 17 Aug (10th)
  Sep  Sun 6th  ease   e4 (-2.31)  Su5→6 Me6→7 Ve5→6 Ma7 Ju5 Sa1 Ra10  · Sun→6th 17 Sep; Venus→6th 9 Sep; Mercury→7th 21 Sep
  Oct  Sun 7th  steady e3 (-3.11)  Su6→7 Me7→6 Ve6→8 Ma7→8 Ju5 Sa1→12 Ra10  · Sun→7th 18 Oct; Venus→7th 3 Oct; Mars→8th 8 Oct; Saturn→12th 20 Oct (Rx); Mercury→6th 21 Oct (Rx); Venus→8th 27 Oct; Mercury retro 7 Oct (7th); Mercury direct 28 Oct (6th)
  Nov  Sun 8th  steady e3 (-2.93)  Su7→8 Me6→8 Ve8→9 Ma8→9 Ju5→6 Sa12 Ra10  · Sun→8th 17 Nov; Mercury→7th 5 Nov; Mars→9th 18 Nov; Venus→9th 21 Nov; Mercury→8th 26 Nov; Jupiter→6th 26 Nov
  Dec  Sun 9th  focus  e1 (-6.43)  Su8→9 Me8→9 Ve9→10 Ma9→10 Ju6 Sa12 Ra10  · Sun→9th 16 Dec; Mercury→9th 15 Dec; Venus→10th 15 Dec; Mars→10th 27 Dec; Saturn direct 24 Dec (12th)
  Key dates: 10 Jan Mars retro; 14 Jan Sun→10th [/sky/makar-sankranti-january-2027]; 25 Jan Jupiter→4th; 6 Feb solar eclipse [/sky/lunar-eclipse-february-2027]; 9 Feb Mercury retro [/sky/mercury-retrograde-february-2027]; 21 Feb lunar eclipse [/sky/lunar-eclipse-february-2027]; 3 Mar Mercury direct [/sky/mercury-retrograde-february-2027]; 1 Apr Mars direct; 13 Apr Jupiter direct; 3 Jun Saturn→1st; 10 Jun Mercury retro; 26 Jun Jupiter→5th; 5 Jul Mercury direct; 18 Jul lunar eclipse; 2 Aug solar eclipse; 9 Aug Saturn retro; 17 Aug lunar eclipse; 7 Oct Mercury retro; 20 Oct Saturn→12th; 28 Oct Mercury direct; 26 Nov Jupiter→6th; 24 Dec Saturn direct
── Cancer (cancer) · western ──
  Year houses (longest stay): Jupiter 2nd, Saturn 10th
    Jupiter  2nd 1 Jan–25 Jul | 3rd 26 Jul–31 Dec
    Saturn   10th 1 Jan–31 Dec
  Energy: Jan 3 Feb 1 Mar 4 Apr 5 May 5 Jun 4 Jul 3 Aug 1 Sep 3 Oct 3 Nov 2 Dec 2
  Best: May, Apr, Jun · Pace yourself: Aug, Feb
  (months: run the tool)
── Karka (cancer) · vedic ──
  Year houses (longest stay): Jupiter 2nd, Saturn 9th, Rahu 7th
    Jupiter  2nd 1 Jan–24 Jan | 1st 25 Jan–25 Jun | 2nd 26 Jun–26 Nov | 3rd 27 Nov–31 Dec
    Saturn   9th 1 Jan–2 Jun | 10th 3 Jun–19 Oct | 9th 20 Oct–31 Dec
    Rahu     7th 1 Jan–31 Dec
    Ketu     1st 1 Jan–31 Dec
  Energy: Jan 3 Feb 1 Mar 1 Apr 2 May 3 Jun 2 Jul 4 Aug 3 Sep 5 Oct 5 Nov 4 Dec 3
  Best: Oct, Sep, Nov · Pace yourself: Feb, Mar
  (months: run the tool)
```

(The tool prints both Cancer years month by month too: `tools/yearly-facts.mjs 2027 all cancer`.)
Note how far the two systems differ for the same slug: Western Aries has Saturn in the 1st all
year, Vedic Mesha has it in the 12th, then the 1st from 3 June, then the 12th again; best months
Jan/May/Jun against Jul/Aug/Sep. That is why the pages are separate.

## 12. Work split

### (a) Engine and pages builder (branch from `y-design`)

Owns every file except `content/yearly/{en,hi,bn}.js`. In order:

1. `YearSignPage` / `YearHubPage`: final markup and CSS (`ye-*` classes in `app/globals.css`, in
   the site's cosmic style: energy strip, tone badges and chips, month chip bar, summary card,
   theme cards, key-date list grouped by month), per section 1; fixed sizes for no layout shift;
   `fa-*` icons must be in `app/_fa/codepoints.txt` (run `python3 tools/fa-subset.py` to add).
2. Calculator: `ZodiacFinder` prop `defaultSystem` and a scroll target that is not hard-wired to
   `.hero-home .zw` (e.g. the closest `.zw` in the same section); `WheelCentre` prop for the
   result link base (`/horoscope/2027/` or `/rashifal/2027/` by system) instead of `/signs/`,
   and the same for its hover prefetch; new `YearReveal` (client) with `composeCard` data of
   both systems as a prop; track `yearly_reveal` / `yearly_open`. The home page must not change.
3. `YearCta` (client): `MySignButton`, install (reuse `InstallPrompt` logic; dispatch
   `ENGAGED_EVENT` after a save), `GoogleButton` when `accountsEnabled`, `SignReminder
   surface="yearly"`; update `ROUTE_NAMESPACES` for `horoscope/[year]` and `rashifal/[year]`
   (the test says which).
4. Internal links table (section 3), the 2028 banner logic (`CURRENT`), the evergreen redirects,
   `EVENTS` additions, the `reminders.month.title` message key (en/hi/bn: the builder writes these
   three short UI strings in `messages/*.json`, or asks the writers) and the month-ahead push (section 10)
   with unit tests next to `tests/unit/signpush.test.mjs`.
5. e2e: each page type in 3 languages 200, canonical, hreflang (ready languages only), JSON-LD
   parses (Article, FAQPage, BreadcrumbList; ItemList on hubs), 320 px fit, a bad year and a bad
   slug 404, the HTML size budget, the calculator reveals a card with Reduce Motion on and off.
6. Do not change `content/yearly/schema.js` without telling the writers; if the plan needs a
   new pool, add it to the schema and the empty files in one commit and report it.

### (b) Writers (one per language, each from `y-design`, in parallel)

- **Your file only**: `content/yearly/en.js`, `hi.js` or `bn.js`. Nothing else.
- Read this doc (sections 8 and 9), `content/kit/<lang>.js` and `content/horoscope/<lang>.js`
  for the house voice, and run
  `node --import ./tests/alias.mjs tools/yearly-facts.mjs 2027 all` (the full facts; the
  per-sign texts must match them; `--sky` for the hub's `hub.*.sky` paragraphs).
- List your keys and bounds: `node --import ./tests/alias.mjs tools/yearly-skeleton.mjs --keys`.
- Write natively: the English sample shows voice and length, not text to translate. Fill
  `names.*` first (every template depends on them), then `fact.*` and `ui.*`, then the pools
  (`month`, `planet`, `nodes`, `station`, `eclipse`), then `signs.*` (both systems), then `hub.*`
  and `faq.*`.
- Check as you go: `node --import ./tests/alias.mjs --test tests/unit/yearly-content.test.mjs`.
  Set `READY = true` when every text is filled and the test passes.
- Look at your pages: build (`NEXT_PUBLIC_SITE_URL=https://zodiac.anupammondal.in npm run build`),
  `next start` on your port, open `/horoscope/2027/aries`, `/rashifal/2027/aries` in your language;
  every `⟨key⟩` marker left is a text still missing.
- Hindi: Vedic planet names as `messages/hi.json astro.planets` (गुरु for Jupiter is fine; be
  consistent), Western as `terms.planets`; Latin digits. Bengali: `_g` / `_l` forms for every sign
  and planet; Bengali digits only through placeholders.

### Integration

Merge order: builder first (or in parallel; the writers touch only their files, the builder never
touches them), then each language as it turns `READY`. The other session's home greeting:
**`NEW_YEAR.href = '/horoscope/2027'`** (exists on this branch for all three languages; the
Vedic hub is `/rashifal/2027` if the greeting wants a per-language target for hi/bn). Both paths
stay valid after 2027 (the 2027 pages are never removed).

## 13. Open points and risks

- Cross-sign reuse (review, Jan 2027): month texts are keyed by house, so a sentence is shared
  by several sign pages of a system (intro and lean 4 of 12, paragraphs up to 7; station
  sentences at most 2 of 12 since the stationHouse texts, was 12). Station lines measured as
  6-word shingles, digits masked, occurrences of shingles on more than 2 of 12 pages, v2 →
  now: en W 2037 → 966, en V 2040 → 978, hi W 2404 → 1218, hi V 2748 → 1260, bn W 1548 → 846,
  bn V 1632 → 774; what is left is all inside the fact frame (body, station word, date: the
  same facts as the "In the sky" lines), past it the worst shingle is on 3 pages (v2: 12).
  Headline, summary, themes,
  FAQ and the fact lines are per page. More variants per house would lower it further. Still
  on all 12 Vedic pages: the `eclipseMore.lunar` line (17 Aug, one text).
- The hub wheel's "today's sky" is sidereal (Lahiri) on the Vedic hubs (`ZodiacWheel sidereal`).
- The calculator's sidereal answer is computed for the birth date (Sun at noon IST, less the
  Lahiri ayanamsa: `siderealSunSlug` in lib/zodiacLogic.js) instead of fixed ranges, which were
  a day off for 7 signs in most years; this also changes the home finder's Sidereal answer on
  those cusp days (a fix). The ranges in lib/signs.js are now the usual Sankranti days.
- Home hero (fixed Jan 2027, branch fx-mysign): a Sidereal answer no longer saves the rashi. Its
  caption offers the Western sign of the same birth date by name ("Save Western sign: Aries" for
  21 Mar 1990, Pisces in the Sidereal zodiac; `kit.rememberWestern`, `savedWestern`,
  `westernSaved`, `westernHint`), computed by `signToRemember` (lib/zodiacLogic.js); when both
  systems give the same sign the usual "Remember {sign}" shows. The stored value is now
  `{ slug, v: 1, sys: 'tropical', from? }` (`from: 'sidereal'` when saved from a Sidereal answer);
  older `{ slug, v: 1 }` values read as before, and a value with another `sys` is ignored.
  Every other writer (sign pages, the horoscope page, Western yearly pages, the reminder panel,
  the home Today card's Forget, moving data) writes a tropical slug. The caption's horoscope
  link follows the same Western sign, by name ("Western horoscope: Aries", `kit.horoscopeWestern`),
  and the pre-paint `data-mysign` scripts (MySignScript, lib/newYear.js) count only a value
  `getMySign` accepts. The Vedic yearly hub now offers the same save in its result card (Jan 2027,
  branch vedic-save; section 1 "Hub"), through the same `RevealSignButton`, and the card's
  Western link next to it follows the same sign (`me.keep`: "Read the Western Aries horoscope for
  2027" under Meena), as the home caption's horoscope link does.
- Thin pages before the texts: prevented (noindex, sitemap and hreflang gated by readiness).
- The ayanamsa fix is in (true Lahiri, as the Swiss Ephemeris): no 2027 Vedic date moved. Times
  moved later by 10-12 minutes for the Sun and 8-10 for Venus; slow or retrograde bodies up to
  about two hours either way (Saturn, Jupiter, Mars), as the ayanamsa grew by about 15″.
- The stored push sign has no system: the month-ahead line is Western (section 10).
- Remembered sign is not in account sync (section 1): future task.
- Bengali Intl month abbreviations ("ফেব") come from the runtime's ICU; Node and browsers agree
  today; the pages are static so only the build's ICU matters.
