# ZodiacSign: HIG implementation plan

Source: 7 audit dimensions, 66 verified findings. They merge into **31 work items** in **8 sequential batches**. Each batch is grouped by file so one engineer can work through them in order without rebase conflicts.

## Design direction (applies to every batch)

These choices settle the conflicts between findings. Each one follows Apple HIG and keeps the cosmic brand.

1. **One tint for actions: gold.** Purple stays as atmosphere (background, glows, illustrations) and is never used as an action colour.
   - `.btn-gold` is the primary button. Allow at most one per screen.
   - `.btn-cosmic` becomes the neutral glass *secondary*.
   - `.btn-outline-cosmic` is the tertiary/secondary outline.
   - `.btn-danger-soft` is for destructive actions.
2. **Dark only, fully committed.** No light theme. Delete ThemeToggle, use a single `theme-color`, and set `data-bs-theme="dark"`.
3. **One card material.** The `.glass` gradient fill with a white hairline and 22px radius. No `backdrop-filter` on cards that sit in the page flow. Blur is kept only where content scrolls underneath: the top bar, the tab bar and dialog backdrops.
4. **Typefaces.**
   - Cinzel is used only for display titles (h1/h2 and the hero) and the brand wordmark (`--font-brand`, which never changes per locale).
   - All controls and labels use the body face (Nunito, or Noto Devanagari/Bengali).
   - Uppercase and letter-spacing apply only to English, via `:lang(en)`.
   - Body text stays 16px. Sizes snap to a 7-step scale.
5. **One navigation model.**
   - Phone (<992px): a compact top bar (44px + safe area) showing the title, a back button, language and account. The tab bar below has Home · Today · Horoscope · Explore · Family. There is no hamburger.
   - Desktop (≥992px): one header row with 4 links + a Tools menu + a right-hand icon cluster.
   - App screens get no marketing footer.
6. **Motion is functional, not ambient.** Static starfield. Every loop stops under Reduce Motion. Every tap gets a pressed state. Hover effects apply only on `(hover:hover)` devices.
7. **Local-first must also mean light and private.** Precache only what actually renders. Never cache `/api/*`. Report save and sync failures honestly.

---

## Batch 0: Delivery, privacy and headers (config only; highest impact per line changed)

### 0.1 Stop caching personal API data

**Merges:** system-2. **Effort:** S.

- `next.config.js` `withPWA({... extendDefaultRuntimeCaching: true, workboxOptions: { runtimeCaching: [...] } })`: add as the **first** entries `{ urlPattern: ({url,sameOrigin}) => sameOrigin && url.pathname.startsWith('/api/'), handler:'NetworkOnly', method:'GET', options:{ cacheName:'apis' } }`, plus the same entry with `method:'POST'`. Using the same `cacheName` removes the default rule.
- `lib/account/client.js`:
  - Add `const dropApiCache = () => { if ('caches' in window) caches.delete('apis').catch(()=>{}) }`.
  - Call it once in AccountSync's mount effect (to clean caches left by existing installs), in `signOutHere()` and in `deleteAccount()`.
- **Verify:** Playwright with the SW allowed. Do the test sign-in, then signout, then `caches.keys()`. No `apis` cache should exist, and `/api/me` should be absent from every cache.

### 0.2 Precache diet and real offline pages

**Merges:** system-1, system-10, and the system-8 storage note. **Effort:** S–M.

- `next.config.js`:
  - `publicExcludes: ['!noprecache/**/*','!signs/*.png','!planets/**/*','!res/**/*','!screenshot*','!screenshots/**/*','!android-icon-*','!apple-icon-*','!ms-icon-*','!maskable_icon*.png']`
  - `workboxOptions.maximumFileSizeToCacheInBytes: 300*1024`
  - `cacheOnFrontEndNav: true, aggressiveFrontEndNavCaching: true`
- Runtime routes:
  - Re-declare the `pages` rule with the exact default matcher (same-origin, not `/api/`, `request.headers.get('RSC') !== '1'`) and set `networkTimeoutSeconds: 4`, `expiration {maxEntries:64, maxAgeSeconds:604800}`.
  - Do the same for `pages-rsc` (`RSC==='1'` and no `Next-Router-Prefetch`).
  - `/account*` navigations use `NetworkOnly`.
  - **No** StaleWhileRevalidate for horoscope or panchang, because both are date-dependent.
- Move `public/signs/*.png` to `assets/og/`. In `app/og/[file]/route.js`, change `dataUrl()` to read `join(process.cwd(),'assets/og',…)`.
- Delete `public/planets` and `public/res` **after owner confirmation (D6)**.
- Warm the offline pages:
  - Add a small client effect in `components/InstallPrompt.js` or a new `components/OfflineWarm.js` mounted in the layout.
  - Once `navigator.serviceWorker.controller` is set and `!navigator.connection?.saveData`, use `requestIdleCallback` to `fetch` `/{locale}/today|kundli|panchang|signs|family|achievements` with `{priority:'low'}`.
  - Do this **after** 0.3, so each cached page is about 100 KB, not 500 KB.
- **Verify:**
  - First visit to `/today`: transfer under 3 MB and `navigator.storage.estimate().usage` under 8 MB.
  - Go offline, then `/signs/leo` and `/kundli` render the real pages.
  - Throttle to 2G with a 30 s stall: the cached page or `/offline` appears within about 5 s.

### 0.3 Stop shipping the CSS three times

**Merges:** system-3 step 1. **Effort:** S.

- Delete `experimental: { inlineCss: true }` from `next.config.js`.
- **Verify:** `/offline` HTML is under 150 KB raw and contains 0 Bootstrap banners. The `/signs/leo` RSC payload contains 0 Bootstrap banners.
- Steps 2 and 3 of system-3 come later (see Batch 7).

### 0.4 Security headers

**Merges:** system-6. **Effort:** S.

- `next.config.js` gets `poweredByHeader:false` and `headers()` for `/:path*` as listed in the finding:
  - frame-ancestors 'none'
  - X-Frame-Options DENY
  - nosniff
  - Referrer-Policy strict-origin-when-cross-origin
  - Permissions-Policy camera=(), microphone=(), geolocation=(self)
  - **Important:** Panchang has a "Use my location" control, so `geolocation=()` would break it. Use `geolocation=(self)`.
- CSP ships first as `Content-Security-Policy-Report-Only`.
- `Cache-Control: public, max-age=604800, stale-while-revalidate=86400` on `/signs/:file*` and `/icons/:file*`.
- No HSTS preload, and no header on `/sw.js`.
- **Verify:** `curl -sI` shows the headers and no `X-Powered-By`. There are no CSP-RO console reports on `/`, `/account` (Google avatar), `/kundli`, `/panchang` or share links.

---

## Batch 1: `app/globals.css` accessibility foundations (CSS only; one file)

### 1.1 Visible focus everywhere

**Merges:** visual-1, a11y-1. **Effort:** S.

Append after the button section. Specificity must beat Bootstrap's `.btn:focus-visible{outline:0}`.

```css
.btn:focus-visible,.navbar-toggler:focus-visible,.form-check-input:focus-visible,
.check-btn:focus-visible,.round-btn:focus-visible,.sign-card:focus-visible,
.share-btn:focus-visible,.swatch:focus-visible,.tabbar a:focus-visible,
.mood-opt:focus-visible,input:focus-visible+label.mood-opt{
  outline:2px solid var(--color-gold)!important;outline-offset:3px;box-shadow:none}
.btn-gold:focus-visible{outline-color:#fff!important;box-shadow:var(--shadow-gold)}
.navbar-toggler:focus:not(:focus-visible){box-shadow:none}
.form-control-cosmic:focus{box-shadow:0 0 0 3px rgba(212,175,55,.45)!important}
```

- Scope `.task-toggle:focus-within` (around line 895) to `.task-toggle:has(:focus-visible)`.
- **Verify:** Tab through `/`, `/today`, `/family` and `/feedback` at 390px. Every focused control shows a gold ring with at least 3:1 contrast against `#0d0221`. Repeat the focus.js script and check that no element reports outline `none`.

### 1.2 Respect Reduce Motion

**Merges:** motion-1, a11y-2. **Effort:** S.

At the end of the file:

```css
@media (prefers-reduced-motion: reduce){
  html{scroll-behavior:auto}
  *:not(.spinner-border):not(.spinner-grow),*::before,*::after{
    animation-duration:.001ms!important;animation-iteration-count:1!important;
    transition-duration:.001ms!important}
  .animate-float,.animate-pulse-glow,.animate-spin-slow,.zodiac-wheel,.shimmer-text{animation:none!important}
  .star{animation:none!important;opacity:calc(var(--max-opacity,.8)*.6)}
  :is(.btn,.share-btn,.check-btn,.choice,.task-toggle,.fb-face,.swatch,.sign-card,.cosmic-card):active{transform:none!important}
}
```

- Delete the narrower blocks at lines 885–888 and 939, because the blanket rule covers them.
- New `lib/motion.js`: `export const scrollBehavior = () => (typeof window!=='undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches) ? 'auto' : 'smooth'`. Use it at `components/astro/Kundli.js:90` and `components/wellness/TodayView.js:480`, and later in ZodiacFinder (5.1).
- **Verify:** Playwright with `reducedMotion:'reduce'`: `document.getAnimations().filter(a=>a.effect.getTiming().iterations===Infinity).length === 0` on `/`, `/signs/aries` and `/compatibility`. html `scroll-behavior` is `auto`. Stars are still visible as static dots.

### 1.3 Pressed states; hover only where hover exists

**Merges:** interact-2, motion-3. **Effort:** S.

- Wrap only the `transform` and `box-shadow` parts of the `:hover` rules for `.btn-cosmic`, `.btn-gold`, `.btn-outline-cosmic`, `.share-btn`, `.cosmic-card`, `.sign-card`, `.fb-face` and `.recap-banner` in `@media (hover:hover) and (pointer:fine){…}`. Colour and border changes on hover may stay global.
- Add:

```css
html{-webkit-tap-highlight-color:transparent}
:is(.btn:not(:disabled),.share-btn,.check-btn,.choice,.task-toggle,.task-row,.fb-face,.mood-opt,.swatch,.sign-card,.member-row,.recap-banner):active{
  transform:scale(.96);filter:brightness(.9);transition-duration:80ms}
.tabbar a:active{background:rgba(255,255,255,.08)}
.tabbar a:active i{scale:.88}
```

- Do **not** apply this to a broad `.glass a`.
- **Verify:** Emulate a touch device (`hasTouch`, `isMobile`). Tap `.btn-gold`: it scales while pressed, and after release its computed `transform` is `none`, not stuck lifted.

### 1.4 Touch targets of at least 44pt on touch devices

**Merges:** interact-3, a11y-10. **Effort:** S.

```css
@media (pointer:coarse){
  .btn,.form-control,.form-select{min-height:44px}
  .btn{display:inline-flex;align-items:center;justify-content:center;gap:.4em}
  .btn-sm{padding-block:.5rem}
  .share-inline .share-btn,.mood-opt,.mood-scale button{width:44px;height:44px}
  .navbar-toggler{min-height:44px}
}
.icon-btn{min-width:44px;min-height:44px;display:inline-flex;align-items:center;justify-content:center}
.swatch{width:44px;height:44px;padding:6px;background-clip:content-box!important;border-radius:50%}
```

- `.icon-btn` is applied to markup in Batches 4 and 5.
- **Verify:** Re-run `small.json`/`tgt.js` at 390x844. With `pointer:coarse`, no interactive element on `/today`, `/family`, `/panchang` or `/kundli` is smaller than 44×44, except inline text links. Desktop rows look unchanged.

### 1.5 Indic typography safety and minimum sizes

**Merges:** type-3, type-4 (CSS part). **Effort:** S.

- `html:is([lang=hi],[lang=bn]) :is(.nav-link,.form-label-cosmic,.element-badge,.footer-heading,.panchang-grid dt,.panchang-table dt,.luck-grid dt,.profile-facts dt,.eyebrow,.fact-label,.tabbar a){letter-spacing:normal;text-transform:none}`
- Set `.panchang-grid dt`, `.luck-grid dt`, `.profile-facts dt`, `.element-badge`, `.e2e-pill`, `.fact-label` and `.legal-note` (the footer disclaimer `<small>`) to `font-size:var(--fs-footnote)` (0.8125rem).
- Kundli SVG: `.k-sign{font-size:11px}` and `.k-planet{font-size:12.5px}`. The matching line-pitch change is in 5.6.
- **Verify:** Zoom crops of `/hi/signs/aries` and `/bn/signs/aries` show letter-spacing `normal` on every dt/label. A computed-size scan finds no reading text under 12px except tab labels (see 2.4).

---

## Batch 2: `app/globals.css` visual system (tokens, materials, buttons, fields)

### 2.1 Tokens

**Merges:** type-5 (tokens only), visual-5 (radius), motion-10, visual-6 (semantic), type-6, type-7. **Effort:** S.

Add on `:root`:

```css
--fs-caption:.75rem;--fs-footnote:.8125rem;--fs-subhead:.9375rem;--fs-body:1rem;
--fs-title3:1.25rem;--fs-title2:1.375rem;--fs-title1:1.75rem;
--r-xs:8px;--r-sm:14px;--r-lg:22px;--r-pill:999px;
--dur-1:120ms;--dur-2:200ms;--dur-3:320ms;
--color-text-body:#e2d8f5;
--success:#4ade80;--warning:#fbbf24;--danger:#f87171;--info:#7dd3fc;
--font-brand:'Cinzel',Georgia,serif;   /* never overridden per locale */
```

- Set `--border-radius-card:var(--r-lg)`, `--app-radius:var(--r-lg)` and `--border-radius-btn:var(--r-pill)`.
- Replace the `50px` and `99px` literals with `var(--r-pill)`.
- Leave `50%` (circles) and 2–4px (bars/hairlines) alone.
- Snap `.task-meta`, `.stat-pill small`, `.ring-legend` and `.badge-card p` to the scale now. Snap other values only when their file is touched later.

### 2.2 Buttons

**Merges:** type-2, visual-2 (CSS), interact-8 (CSS), motion-10. **Effort:** S.

- `.btn-cosmic, .btn-gold, .btn-outline-cosmic`: `font-family:var(--font-body); font-weight:700; letter-spacing:0; text-transform:none`.
- `.btn-gold`:
  - At rest: `box-shadow:none`.
  - On hover (inside the hover media query): `var(--shadow-gold)`.
  - `transition: transform var(--dur-2) var(--spring), box-shadow var(--dur-2) var(--ease-out), background-color var(--dur-2)`.
- `.btn-cosmic` becomes the secondary: `background:rgba(255,255,255,.08); border:1px solid var(--glass-border); color:var(--color-text-primary)!important; box-shadow:none`, with hover `background:rgba(255,255,255,.12)`.
- Replace all 12 `transition: all …` rules with explicit properties. For `.navbar-cosmic`, transition only `background-color, box-shadow`.
- New `.eyebrow{font-family:var(--font-body);font-size:var(--fs-footnote);font-weight:700;color:var(--color-gold)} :lang(en) .eyebrow{text-transform:uppercase;letter-spacing:.06em}`. Apply it to `.footer-heading` as well.
- Leave `.app-section-title` unchanged.

### 2.3 Materials and blur

**Merges:** visual-5, visual-10, motion-8. **Effort:** S.

- Remove `backdrop-filter` and `-webkit-backdrop-filter` from `.glass` (line 740), `.cosmic-card` (226), `.cosmic-card-glass` (241) and `.result-card` (578). Keep each card's existing translucent fill; do not swap in a purple fill.
- Give `.cosmic-card` and `.cosmic-card-glass` the `.glass` fill and border: `background:linear-gradient(160deg,rgba(255,255,255,.09),rgba(255,255,255,.03)); border:1px solid var(--glass-border); border-radius:var(--r-lg)`.
  - **Keep** the existing hover lift (inside the hover media query).
  - Keep the gold border-color on hover and in the selected state.
- Keep blur on `.navbar-cosmic`, `.tabbar` and the `::backdrop` rules.
- Progressive enhancement: `@media (prefers-reduced-transparency: reduce){.navbar-cosmic,.tabbar{backdrop-filter:none;-webkit-backdrop-filter:none;background:rgb(16,4,36)}}`.
- **Verify:** Screenshots of `/compatibility`, `/today` and `/account` at 390px show the same card look. Count elements with `backdrop-filter` in view: at most 3 per page. Scroll the home page at 6x CPU throttle: average frame time is lower than the 35.6 ms baseline.

### 2.4 Tab bar

**Merges:** nav-10, type-4 (tab part), type-9 (tab part). **Effort:** S.

```css
.tabbar a{flex:1;min-width:0;min-height:49px;font-size:var(--fs-caption);font-weight:600}
html:is([lang=hi],[lang=bn]) .tabbar a{font-size:var(--fs-footnote);line-height:1.2}
.tabbar a span{white-space:nowrap;max-width:100%;overflow:hidden;text-overflow:ellipsis}
.tabbar a i{font-size:1.35rem;display:inline-flex;align-items:center;justify-content:center;
  width:56px;height:30px;border-radius:var(--r-pill);transition:background-color var(--dur-2)}
.tabbar a.active i{background:rgba(212,175,55,.16);transform:none}
.tabbar a.pending i{background:rgba(212,175,55,.10)}
```

- Every icon gets the same box, so nothing shifts when a tab becomes active.
- Do not mix `far` and `fas` icons.
- **Verify:** At 360px and 390px, in en/hi/bn, all 5 labels fit or ellipsize, and the active icon's bounding box equals its neighbours'.

### 2.5 Form fields

**Merges:** visual-8, interact-8 (fields). **Effort:** S.

- `.form-control-cosmic`: replace the `background:… !important` shorthand with `background-color:rgba(255,255,255,.05)!important` (on `:focus`, `.08`). Add `color-scheme:dark`.
- Promote the `.sheet .form-control`/`.form-select` rules to global `.form-control, .form-select` dark-glass styles, with `:focus{border-color:var(--color-gold);box-shadow:0 0 0 .2rem rgba(212,175,55,.25)}`.
- `.form-select{--bs-form-select-bg-img:url("data:image/svg+xml,%3csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16'%3e%3cpath fill='none' stroke='%23d4af37' stroke-linecap='round' stroke-linejoin='round' stroke-width='2' d='m2 5 6 6 6-6'/%3e%3c/svg%3e");background-position:right 1rem center;background-size:16px 12px;padding-right:2.75rem}` and `.form-select option{color:#111}`.
- **Verify:** The calendar glyph on the home date field is light. The `/compatibility` sign selects show a gold chevron. The `/kundli` and `/feedback` fields are dark glass, like the MemberSheet.

### 2.6 Semantic colours on dark

**Merges:** visual-7. **Effort:** S.

- `.text-success{color:var(--success)!important}` and `.text-danger{color:var(--danger)!important}`.
- `.btn-outline-danger{--bs-btn-color:#fca5a5;--bs-btn-border-color:rgba(248,113,113,.6);--bs-btn-hover-bg:rgba(239,68,68,.2);--bs-btn-hover-color:#fee2e2;--bs-btn-hover-border-color:#f87171}`.
- Leave `.bg-success` alone. The Eclipses badge is handled in 5.6.
- **Verify:** The contrast.js scan finds no failures under 4.5:1 on `/panchang` or `/family`.

### 2.7 Viewport units and offsets

**Merges:** motion-12, nav-7, type-9. **Effort:** S. One coherent offset model, in rem so it scales with text size.

```css
:root{--nav-h:2.75rem}                       /* phone compact bar (2.1) */
@media (min-width:992px){:root{--nav-h:4.5rem}}
.navbar-cosmic{padding-top:env(safe-area-inset-top);min-height:calc(var(--nav-h) + env(safe-area-inset-top))}
.app-shell{padding-top:calc(var(--nav-h) + env(safe-area-inset-top) + 1.5rem);min-height:100vh;min-height:100svh}
.astro-hero,.hero-section{padding-top:calc(var(--nav-h) + env(safe-area-inset-top) + 2rem)}
.hero-section{min-height:100vh;min-height:100svh}
.skip-link:not(:focus){transform:translateY(-120%)}
```

- Use `svh`, not `dvh`.
- Inline `paddingTop:80` values are removed in Batch 3.
- **Verify:**
  - At 1280px, the `/today` h1 top is 24px or more below the navbar bottom in en/hi/bn.
  - At 200% root font size on `/today` and `/horoscope`, the header does not cover the title and `scrollWidth === innerWidth`.

---

## Batch 3: Shell and navigation (`layout.js`, `Navbar.js`, `TabBar.js`, `Footer.js`, new `/explore`, messages)

### 3.1 Root layout

**Merges:** visual-4, a11y-5, a11y-8 (provider), nav-4, motion-5 (fonts). **Effort:** S. File: `app/[locale]/layout.js`.

- `themeColor: '#0d0221'` as a single value. `msapplication-TileColor` becomes `#0d0221`. Add `data-bs-theme="dark"` on `<html>`. Delete `components/ThemeToggle.js` (this also resolves the ThemeToggle part of a11y-12).
- Add `components/LocaleCookieSync.js` (client), with `useEffect(()=>{document.cookie=`NEXT_LOCALE=${locale};path=/;max-age=31536000;samesite=lax`},[locale])`. Keep cookie detection otherwise.
- Add `components/LiveRegion.js`:
  - `AnnounceProvider` renders one persistent `<div className="visually-hidden" role="status" aria-live="polite" aria-atomic="true">`.
  - `useAnnounce()` clears the message, then sets it after `setTimeout(…,50)`.
  - Mount it inside `NextIntlClientProvider`.
- Add `components/SiteFooter.js` (client): `usePathname()` and return `null` for `/today`, `/family`, `/family/join`, `/achievements`, `/account` and `/compatibility/invite` (after stripping the locale prefix). Otherwise render `<Footer/>`. Replace `<Footer/>` at line 117 with it.
- Preload only the Latin Nunito 600 and Cinzel 700 woff2 files. The font-metric fallback is deferred.
- **Verify:**
  - Light-mode emulation produces a single `theme-color` meta with value `#0d0221`.
  - The SW sequence `/hi` → `/hi/today` → `/bn/today` → `/en/panchang` ends at pathname `/panchang` with `lang=en`. Make this a Playwright regression test.
  - The footer is absent on the 6 app routes and present on `/signs/aries`.

### 3.2 Navbar: desktop

**Merges:** nav-1, type-1, motion-5 (overflow), nav-8, motion-10 (inline style). **Effort:** M. Files: `components/Navbar.js`, globals.css.

- Desktop links: **Today, Horoscope, Signs, Family**, plus **Tools** as a disclosure button with `aria-expanded`. Tools contains Panchang, Kundli, Compatibility and Eclipses. Drop "Home", because the brand links to `/`.
- Right-hand cluster:
  - Language button (`fa-globe` + short locale name "EN/हि/বা") that opens a menu.
  - Account button (`fa-circle-user`) whose menu holds Account and Achievements.
  - Each button is 44px or larger.
- The gold Today pill becomes a normal link by default (see D2).
- CSS:
  - `.navbar-cosmic .nav-link{text-transform:none;letter-spacing:0;white-space:nowrap;padding:.5rem .75rem!important}`
  - `@media (min-width:992px) and (max-width:1399.98px){.navbar-cosmic .nav-link>i{display:none}}`
- Active state: `active = href==='/' ? pathname==='/' : pathname.startsWith(href)`, used for both className and `aria-current`. The Tools button is active when the path starts with one of its children.
- The Tools and language menus close on Escape (returning focus to their trigger), on a pointerdown outside them, and on a pathname change. This covers a11y-9 for the menus that remain.
- Delete the inline `style={{transition:'all 0.3s ease'}}` at line 36.
- **Verify:** Playwright at 992, 1024, 1280 and 1440 in en/hi/bn: every top-level item has `right <= innerWidth` and `height <= 44`, `documentElement.scrollWidth === innerWidth`, and `/signs/aries` highlights Signs.

### 3.3 Navbar: phone compact bar and back affordance

**Merges:** nav-2, nav-5, a11y-9. **Effort:** M. Files: `Navbar.js`, globals.css, and the pages that pass a parent.

- **Below 992px**, render a 44px bar plus safe area with the same translucent blur as `.tabbar`. It contains:
  - Leading: a back link if the page provides `back={{href,label}}`, otherwise the brand mark. Brand on Home.
  - Centre: the title, at 17px semibold body face, ellipsized.
  - Trailing: the language button, which opens a bottom sheet `<dialog class="sheet">` listing the 3 locales with `lang`/`hrefLang`, and the account icon link.
- Remove `.navbar-toggler` and the collapse menu with `d-none d-lg-flex`. With the hamburger gone, a11y-9's Escape issue disappears on phones.
- Deliver the title and back link through a `PageChrome` context set by each page. Simplest form: a `<NavMeta title back/>` client component that writes into a context read by Navbar.
- Parents:
  - `signs/[slug]` gets back to "All Signs" (`/signs`).
  - `compatibility/invite` gets back to Compatibility.
  - `family/join` gets back to Family.
  - `/explore` children (signs, panchang, kundli, compatibility, eclipse) get back to Explore.
- `components/wellness/JoinFamily.js`: under the `preview?.error` paragraph, add `<Link href="/family" className="btn btn-gold px-4 mt-2">{t('goToFamily')}</Link>`.
- Hide-on-scroll is deferred.
- **Ordering:** ship this in the same release as 3.4. Otherwise Signs, Kundli and the other astrology pages would have no phone entry point.
- **Verify:**
  - At 390px, chrome height is 44 + 61 px (under 13% of 844px).
  - `/signs/aries` scrolled still shows "‹ All Signs".
  - Every route listed in the brief is reachable from the tab bar within 2 taps.
  - The language sheet switches locale in all 3 languages.

### 3.4 Tab set and Explore hub

**Merges:** nav-3, motion-6 (tab pending). **Effort:** M. Files: `TabBar.js`, new `app/[locale]/explore/page.js`, messages.

- Tabs: **Home** (`fa-house`), **Today**, **Horoscope**, **Explore** (`fa-compass`), **Family**. Awards is removed (see D1).
- Explore is active for `/explore`, `/signs`, `/compatibility`, `/panchang`, `/kundli` and `/eclipse`.
- `/explore` is a server page with PageHeader (compact) and a `.glass` list of 5 rows (icon, title, one-line subtitle, chevron) reusing existing page titles and descriptions. It also has a "Your progress → Achievements" row.
- Pending feedback: wrap each tab's content in a `TabLinkInner` child that uses `useLinkStatus()` and adds `.pending`.
- **Verify:** Every phone route shows exactly one active tab. Tapping a tab under 4x CPU throttle shows the pending state within 1 frame.

### 3.5 Account rows for the content that moved

**Merges:** nav-3, nav-4. **Effort:** S. File: `components/account/AccountView.js`.

- Add list rows for Achievements, About, Privacy, Terms and Feedback, reusing the existing nav and footer keys.

### Messages for Batch 3

Add to `en`, `hi` and `bn`.

| key | en | hi | bn |
|---|---|---|---|
| nav.explore (exists in one namespace; add under `nav`) | Explore | खोजें | অন্বেষণ |
| nav.tools | Tools | टूल्स | টুলস |
| nav.language | Language | भाषा | ভাষা |
| nav.account | Account | खाता | অ্যাকাউন্ট |
| nav.back (a11y prefix) | Back to {label} | {label} पर वापस | {label}-এ ফিরুন |
| family.goToFamily | Go to Family | परिवार पर जाएँ | পরিবারে যান |
| explore.title | Explore | खोजें | অন্বেষণ |
| explore.subtitle | Signs, charts and the sky today | राशियाँ, कुंडली और आज का आकाश | রাশি, কুণ্ডলী ও আজকের আকাশ |

Also rename the existing `nav.awards` label to **"Achievements" / "उपलब्धियाँ" / "অর্জন"** so it matches the page title wherever it remains (menus and Account).

---

## Batch 4: Page headers and content pages (one `PageHeader` component, then each page)

### 4.1 PageHeader

**Merges:** nav-6, type-10, type-6, type-2 (eyebrow usage), nav-7 (inline offsets). **Effort:** M.

- New `components/PageHeader.js`: `<PageHeader crumbs eyebrow title subtitle size="large|compact" align="start|center" dates/>`.
  - The breadcrumb always comes first, keeping the existing Breadcrumbs JSON-LD.
  - `large` (Home hero, `/signs`, `/compatibility`): `clamp(2.2rem,5vw,3.5rem)`, centred, shimmer allowed (it stops under 1.2).
  - `compact` (Panchang, Kundli, Eclipse, Horoscope, Feedback, Explore, InfoPage): `clamp(1.75rem,4vw,2.4rem)`, start-aligned, no shimmer. The subtitle is start-aligned with `max-width:620px`.
  - Headings in hi/bn keep `line-height:1.3` or more.
  - `dates` ("Published/Updated") is shown only on `signs/[slug]` and `eclipse`.
  - Subtitle: `font-weight:400; color:var(--color-text-body)`.
- Replace the inline headers in `kundli`, `panchang`, `eclipse`, `horoscope` (via `HoroscopeView.js` `heroExtra`), `feedback`, `compatibility`, `signs/page.js` and `components/InfoPage.js`.
- Remove every inline `paddingTop:'80px'`: `page.js`, `signs/page.js`, `signs/[slug]/page.js`, `compatibility/page.js`, `HoroscopeView.js`, `not-found.js`, `InfoPage.js`.
- Reading text uses `--color-text-body`: `signs/[slug]/page.js:110`, `.prose-cosmic p, li` (globals) and `HoroscopeCard.js:42`. Muted stays for metadata.
- Inline label styles move to classes:
  - `signs/[slug]/page.js:129` and `HoroscopeView.js:70` become `.eyebrow`.
  - `signs/[slug]/page.js:283` and `ZodiacFinder.js:136` become `.fact-label`.
  - `HoroscopeView.js:98` sign-list dates use `var(--fs-footnote)`.
- `Navbar.js:51` and `Footer.js:33` wordmark use `fontFamily:'var(--font-brand)'`.
- **Verify:**
  - On `/kundli` at 390x844, the first form field is above y=400.
  - The breadcrumb sits above the title on every content page.
  - `/hi/signs/aries`: the wordmark is Cinzel and the paragraph colour is `#e2d8f5`.
  - Desktop CLS on `/signs` stays at 0.

### 4.2 Home feature cards

**Merges:** visual-6 (actionable part), visual-2 (Home pair). **Effort:** S. File: `app/[locale]/page.js`.

- Delete the `gradient` fields at lines 32–58 and their inline style. All 4 cards use `.cosmic-card` (now the glass material) with gold icons.
- Hero pair: **"Reveal My Sign" becomes `btn-gold`** (the finder is the home task) and **"Open Today" becomes `btn-outline-cosmic`**.

---

## Batch 5: Content components

### 5.1 ZodiacFinder

**Merges:** interact-10, motion-7, visual-2. **Effort:** S. File: `components/ZodiacFinder.js`.

- Compute the result synchronously and remove the `loading` state and spinner.
- After `setResult`, in `requestAnimationFrame`, call `resultRef.current?.scrollIntoView({block:'nearest',behavior:scrollBehavior()})`. Do **not** move focus, because the existing `role="status"` region announces the result.
- `.result-card` animation in globals: `fade-in-up .3s var(--ease-out)` with a 12px offset.
- CTA at line 116 becomes `btn-gold`. The element ternary at line 156 becomes `<i className="fas fa-fire|fa-mountain|fa-wind|fa-droplet" aria-hidden="true"/>`.

### 5.2 Sign identity artwork

**Merges:** visual-3. **Effort:** M.

- New `components/SignGlyph.js`: `<img src={sign.image} width={size} height={size} alt="" decoding="async" loading="lazy"/>`.
- Use it in `ZodiacCard.js:18`, the `signs/[slug]` hero, the TodayView sign hero, `wellness/shared.js:26` (avatar), InviteMatch, FamilyView and HoroscopeView.
- `ZodiacCard.js:26` element emoji becomes FA icons.
- `lib/zodiacData.js:24`: Aquarius `🌊` becomes `🏺`. Keep `sign.emoji` only for `<option>` text and share strings.
- **Verify:** The `/` sign grid, `/signs/aries`, and the `/today` and `/family` avatars render the webp art identically under Android and iOS UAs. No 👯, 👧 or 🌊 remains in rendered UI except in `<option>` text.

### 5.3 Primary and secondary roles at call sites

**Merges:** visual-2, interact-8, interact-7. **Effort:** S.

- Become **`btn-gold`**: `CompatibilityChecker.js:90`, `compat/InviteMatch.js:78`, `FeedbackForm.js:93`, `not-found.js:16`, `offline/page.js:60`, `signs/page.js:105`.
- Become **`btn-outline-cosmic`**: `Panchang.js:112–115` (these also get `.icon-btn`, and drop `btn-sm`), `Kundli.js:159`, `FeedbackForm.js:49`.
- Sign `<select>`s at `CompatibilityChecker.js:~70`, `CompatInvite.js:61` and `InviteMatch.js:67` become `form-select form-control-cosmic`.
- Remove `style={{color:'#1a0533'}}` at `Kundli.js:141`, `MemberSheet.js:156` and `Panchang.js:116`.
- InstallPrompt keeps one gold "Install" button. The banner is its own surface.
- **Audit rule:** at most one visible `.btn-gold` per viewport. Check with a Playwright count on each route at 390px and 1280px.

### 5.4 Feedback form

**Merges:** interact-11, a11y-3 (faces). **Effort:** S. File: `FeedbackForm.js`.

- Send stays enabled. When the message is too short:
  - Show an inline `#fb-message-error` (`feedback.tooShort`).
  - Set `aria-invalid` and `aria-describedby` on the textarea.
  - Focus the textarea.
- Contact field: `autoCapitalize="off" autoCorrect="off" spellCheck={false}`, and no forced `inputMode`.
- The faces radiogroup uses the native radio pattern (see 6.3).

### 5.5 InstallPrompt

**Merges:** interact-6, a11y-11. **Effort:** S. File: `components/InstallPrompt.js`, plus a little CSS.

- Show the banner only when `visits >= 2` (localStorage counter, try/catch) **or** after the first ritual is ticked or the first profile is added.
- Dismiss stores a timestamp, and the banner re-shows after 30 days (see D4).
- Layout: one row, at most 72px, `flex-nowrap`. 40px icon, title plus a one-line hint with an inline `fa-arrow-up-from-bracket` share glyph on iOS, and a 44×44 `<button className="icon-btn" aria-label={t('dismiss')}><i className="fas fa-xmark" aria-hidden="true"/></button>` at the trailing edge.
- Semantics: `<aside className="pwa-banner" aria-labelledby="pwa-title">` with `<h2 id="pwa-title" className="h6 m-0">`, no `role="dialog"` and no `aria-live`.

### 5.6 Astro tools

**Merges:** type-4 (Kundli), interact-12, a11y-8 (Kundli), motion-4 (eclipse), visual-7 (badge), interact-3. **Effort:** S–M.

- `components/astro/Kundli.js`:
  - Line pitch at line 41 becomes `y = top + 12 + k*14`. Check that houses with 3 or more planets in hi/bn stay inside the diamond; if not, use `.k-planet{font-size:11.5px}` for those houses.
  - Prefill: `restoredRef` is set when the saved kundli is restored. Add an effect on `[members.length, state?.activeId]` that fills from the active member with a dob (falling back to `self`) only if `!restoredRef.current && !form.memberId && !form.date`.
  - Move the "—" option to the end and label it `t('someoneElse')`.
  - Remove `aria-live` from `#k-result`. On submit, focus `h2#k-sum` (with `tabIndex={-1}`) and `announce()` a one-line summary.
- `components/astro/Panchang.js`: the date input gets `.form-control` (not `-sm`) and the chevrons get `.icon-btn`.
- `components/astro/Eclipses.js:38`: replace the "…" placeholder with a skeleton list of the same row count and height, with `aria-busy` on the container. Line 58: the badge becomes `bg-success text-dark`.
- **Verify:** `/eclipse` desktop CLS under 0.05. On `/kundli` with Asha seeded, the date shows 1990-04-01. `/hi/kundli` chart labels do not overlap.

### 5.7 Locale-correct dates and numbers

**Merges:** a11y-4. **Effort:** S.

- `i18n/routing.js`: `export const intlLocale = (l) => ({en:'en-IN',hi:'hi-IN',bn:'bn-IN'})[l] || l`.
- Wrap every Intl call in the files listed in a11y-4: `lib/zodiacData.js:30`, `astro/common.js:67-70`, `HoroscopeView.js:27`, `PageDates.js:4`, `cosmic/Guidance.js:12-15`, `wellness/shared.js:50-51`, `FamilyView.js:127`, `Kundli.js:18,52-53,103`, `signs/[slug]/page.js:225`.
- **Verify:** The `/panchang` H2 reads "Thursday, 17 December 2026". There are no hydration warnings.

### 5.8 StarField rebuild

**Merges:** motion-2. **Effort:** M.

- `components/StarField.js` becomes a server component that renders `<div className={`starfield starfield--${density}`} aria-hidden="true"/>`.
- In globals, `.starfield` is a fixed list of 20–30 `radial-gradient(1px 1px at x% y%, rgba(255,255,255,a), transparent)` layers, with 2 density classes.
- Optional twinkle: 6 pseudo-element stars, only under `@media (prefers-reduced-motion:no-preference) and (min-width:992px)`.
- Update the call sites: `page.js`, `signs/page.js`, `signs/[slug]/page.js`, `kundli/page.js`, `eclipse/page.js` (and `horoscope` if it uses StarField).
- **Verify:** Infinite animations on `/` at 390px: 0 or 1 (the wheel, if kept). Home scroll at 6x throttle averages under 22 ms/frame. The hero still looks starry in `m_.png`.

---

## Batch 6: Wellness screens and store

### 6.1 Today checklist rows

**Merges:** interact-9. **Effort:** S. File: `TodayView.js:370–390`, plus CSS.

For `kind==='check'`:

```jsx
<li className={…}><button type="button" className="task-row" aria-pressed={value===true} onClick={()=>onChange(value!==true)}>
  <Icon3D …/><span className="task-body"><span className="task-name d-block">{name}</span><span className="task-meta d-block">{meta}</span></span>
  <span className="check-btn" aria-hidden="true"><i className="fas fa-check"/></span></button></li>
```

- Use `<span>` elements, not `<p>`.
- CSS: `.task-row{display:flex;align-items:center;gap:inherit;width:100%;text-align:start;background:none;border:0;color:inherit;padding:0}`.
- Focus ring goes on `.task-row:focus-visible`.

### 6.2 Today: other fixes

**Merges:** type-8, a11y-7, visual-3 (freeze), visual-2 (plans), interact-3 (reminders), a11y-8, motion-6 (skeleton). **Effort:** S–M.

- Number formatting:
  - Memoised `pctFmt = new Intl.NumberFormat(intlLocale(locale),{style:'percent',maximumFractionDigits:0})` at line 236.
  - Use the same formatter for the badge-count pill.
  - In messages, change numeric placeholders to `{x, number}`. Find them with `grep -nE '\{(done|total|count|n|xp|days|level|know|align|spirit)\}' messages/*.json`. This covers `doneCount`, `ringsLabel`, `toNext` and the badge counts, in all 3 files.
- Line 231's h2 uses `t('progressTitle')`.
- Freeze banner (lines 249–250): `<Icon3D name="freeze" size={18}/>` followed by the text. Remove "❄️ " from `freezeReady`/`freezeUsed` in en/hi/bn.
- Plan "Start" buttons at line 448 become `btn btn-sm btn-outline-cosmic`. Only the recommended plan keeps `btn-gold`.
- Reminders (lines 633–641): the checkbox and title become one `<label>` row at least 44px tall, using `.form-check.form-switch` with `.form-check-input{width:2.75rem;height:1.5rem}`. Time inputs drop `-sm`.
- The xp-toast (line 195) and the lines 677/681/691 status nodes become plain visual elements plus `announce(...)`.
- Loading at lines 46 and 289: render a `<Skeleton variant="today"/>` (new `components/Skeleton.js`, static under reduce) instead of the text.
- `scrollBehavior()` at line 480.

### 6.3 Radios that behave like radios

**Merges:** a11y-3. **Effort:** M. Files: `TodayView.js` (mood), `FeedbackForm.js` (faces), `MemberSheet.js` (swatches), CSS, messages.

- Use the native pattern:
  - `<fieldset><legend className="visually-hidden">{name}</legend>`
  - Then `<input type="radio" className="visually-hidden" name=… id=… checked onChange/>` and `<label htmlFor className="mood-opt">` with an `aria-hidden` emoji or swatch plus a `visually-hidden` text name.
- CSS: `input:checked+label` carries the `.on`/`.active` styles, and `input:focus-visible+label` carries the ring.
- Mood gets a separate small "Clear" text button instead of toggling a radio off.
- Swatch names come from `app.colors.*` (table below).
- **Verify:** On `/today`, there is a single Tab stop in the mood group and arrow keys change the selection. VoiceOver/axe names read "Violet" and so on, not hex codes.

### 6.4 Family

**Merges:** interact-1, interact-7, a11y-6, a11y-12, motion-4, visual-7. **Effort:** M. Files: `FamilyView.js`, `FamilyShare.js`, new `components/ConfirmSheet.js`, `MemberSheet.js`, `ShareCard.js`.

- `ConfirmSheet` builds on `<dialog class="sheet">`. It takes `title`, `message`, `confirmLabel`, `destructive`, `onConfirm`. Cancel is autofocused, and the confirm button is `.btn-danger-soft` and full width.
- Replace all 4 `window.confirm` calls (`FamilyView.js:96,143` and `FamilyShare.js:83–84`). Reuse the existing `removeConfirm`, `leaveConfirm` and similar strings as the message, and add verb labels.
- Remove the trash button from cards. Remove becomes a full-width `text-danger` row at the bottom of the MemberSheet in edit mode, available for every relation. For `self`, use stronger copy.
- **Undo is deferred** (see D5).
- "Add family member" in the page header becomes a 44px `+` `.icon-btn` at the trailing edge of the title, with `aria-label={t('addMember')}`. The empty state keeps the gold Add button. "Invite family" stays as the gold primary.
- `FamilyShare.js:83` becomes `btn-outline-cosmic` and `:84` becomes `btn-danger-soft`. "Delete all family data" becomes `btn-danger-soft`.
- Accessible names:
  - Edit, Copy, checklist and chart buttons use the new `{name}` keys. Guidance gets a `subject` prop.
  - The section uses `aria-labelledby={`member-name-${id} prof-${id}`}`.
  - Hearts at line 262 go inside `<span aria-hidden="true">`.
- `ShareCard.js:188`: `aria-label={c('close')}` with ✕ inside `<span aria-hidden="true">`.
- CLS: while `!profiles`, render the harmony card and each profile block as skeletons with a fixed min-height. Line 60's "loading" text becomes a Skeleton.
- Copy buttons (`Guidance.js:79`, `FamilyShare.js:67`, `AchievementsView.js:306`, `CompatInvite.js:81`) call `announce(t('copied'))`. The conditional `role=status` at `FamilyView.js:100,150`, `CompatInvite.js:73` and `FamilyShare.js:78` becomes plain elements plus announce.
- **Verify:**
  - No `window.confirm` remains in the code (grep).
  - axe reports 0 violations on `/family` in en/hi/bn.
  - Desktop `/family` CLS under 0.05.
  - `/family` has exactly one `.btn-gold`.

### 6.5 MemberSheet as a real sheet

**Merges:** interact-4. **Effort:** M. File: `MemberSheet.js`, plus CSS.

- Sticky `<header class="sheet-header">`: a 44px Cancel text button, a centred title, and a 44px Save text button (`form="member-form"`). Style: `position:sticky;top:0;background:#1a0b33;z-index:1;margin:-1.5rem -1.5rem 1rem;padding:.75rem 1rem;border-bottom:1px solid var(--glass-border)`. Remove the bottom button row.
- Below 576px: `.sheet:modal{margin:auto 0 0;width:100vw;max-width:100vw;max-height:92dvh;border-radius:28px 28px 0 0}`. Add a 36×5 grabber via `::before` and the existing sheet-in spring.
- Dirty handling:
  - `dirty` = a JSON comparison of the form with its initial value.
  - `onCancel`: if dirty, call `preventDefault()` and open ConfirmSheet ("Discard changes?" with Discard as destructive and Keep editing).
  - Backdrop click (`e.target===dialog`) goes through the same check.
  - Do not rely on blocking repeated Escape presses (CloseWatcher): a second Escape may close the sheet, which is acceptable.
- Edit mode: no autofocus on Name. Put `autoFocus` and `tabIndex={-1}` on the heading. Add mode keeps Name autofocus only on `(pointer:fine)`.
- **Verify:** At 390px, Save is visible without scrolling. Escape with typed data shows the discard prompt. A backdrop tap closes a clean sheet.

### 6.6 Celebration on arrival

**Merges:** interact-5, motion-9. **Effort:** M. Files: `TodayView.js`, `Celebration.js`, CSS, messages.

- Badges and levels earned *before* mount: record their ids in a ref at mount. Do not open the modal; instead show an inline glass banner at the top of Today: Icon3D badge + "New badge: {name}" + a 44px "View" button. "View" opens the existing Celebration sheet with confetti (this keeps rewards for actions taken on /family). Dismiss calls `markBadgesSeen`.
- Badges, levels and streaks earned on this screen keep the immediate modal.
- Exit transition: `.celebration{transition:opacity var(--dur-3),transform var(--dur-3),overlay var(--dur-3) allow-discrete,display var(--dur-3) allow-discrete}` with an `@starting-style` entry, so the dialog fades and slides out on close. Safari before 18 closes instantly, which is acceptable. Add this to the reduced-motion handling.
- See D3 for the owner check.

### 6.7 Rings draw-in

**Merges:** motion-11. **Effort:** S. File: `Rings.js`.

- `const [drawn,setDrawn]=useState(false); useEffect(()=>{requestAnimationFrame(()=>setDrawn(true))},[])`. While `!drawn`, offset = full circumference.
- Key `<Rings>` by member id.
- No change is needed for reduce, because 1.2 already removes the transition.

### 6.8 Achievements

**Merges:** visual-3, motion-6. **Effort:** S. File: `AchievementsView.js`.

- At lines 101 and 175, "🔥" becomes `<i className="fas fa-fire" style={{color:'var(--warning)'}} aria-hidden="true"/>`. The `sub` at line 101 becomes a node.
- Line 24's loading text becomes a Skeleton.
- Add optional `loading.js` for `/today`, `/family` and `/achievements` that renders the same Skeleton.

### 6.9 Store: honest saves and safe export

**Merges:** system-8, system-11. **Effort:** S. File: `lib/wellness/store.js`.

- `commit()` sets a module-level `persistFailed` flag (true on catch, false on success) and emits. Add a `useSaveStatus()` hook. TodayView and FamilyView render a small non-blocking notice `app.saveFailed` when it is true. Apply the same treatment at `lib/account/client.js:15`.
- `exportJson(){ const {family,referral,notify,...rest}=snapshot(); return JSON.stringify(rest,null,2) }`.
- `importJson` → `commit({...empty(),...parsed,family:snapshot().family,referral:snapshot().referral,notify:snapshot().notify})`. If the device is in a family, append `app.importShared` to the existing importDone message.

### Messages for Batches 5–6

Add to `en`, `hi` and `bn`.

| key | en | hi | bn |
|---|---|---|---|
| app.progressTitle | Today's progress | आज की प्रगति | আজকের অগ্রগতি |
| app.editMemberNamed | Edit {name}'s profile | {name} की प्रोफ़ाइल बदलें | {name}-এর প্রোফাইল সম্পাদনা করুন |
| app.checklistNamed | Go to {name}'s checklist | {name} की चेकलिस्ट पर जाएँ | {name}-এর চেকলিস্টে যান |
| app.chartNamed | {name}'s birth chart | {name} की जन्म कुंडली | {name}-এর জন্মকুণ্ডলী |
| cosmic.copyFor | Copy for {name} | {name} के लिए कॉपी करें | {name}-এর জন্য কপি করুন |
| common.close | Close | बंद करें | বন্ধ করুন |
| app.removeAction | Remove | हटाएँ | সরান |
| app.removeTitle | Remove {name}? | {name} को हटाएँ? | {name}-কে সরাবেন? |
| app.deleteAllAction | Delete all | सब हटाएँ | সব মুছুন |
| app.leaveAction | Stop syncing | सिंक बंद करें | সিঙ্ক বন্ধ করুন |
| app.discardTitle | Discard changes? | बदलाव छोड़ दें? | পরিবর্তনগুলি বাতিল করবেন? |
| app.discard | Discard | छोड़ें | বাতিল করুন |
| app.keepEditing | Keep editing | बदलाव जारी रखें | সম্পাদনা চালিয়ে যান |
| app.newBadge | New badge: {name} | नया बैज: {name} | নতুন ব্যাজ: {name} |
| app.view | View | देखें | দেখুন |
| app.moodClear | Clear | हटाएँ | মুছুন |
| app.saveFailed | Couldn't save on this phone. Sign in to back up, or free up space. | इस फ़ोन पर सेव नहीं हो सका। बैकअप के लिए साइन इन करें या जगह खाली करें। | এই ফোনে সেভ করা যায়নি। ব্যাকআপের জন্য সাইন ইন করুন বা জায়গা খালি করুন। |
| app.importShared | Shared with your family on next sync. | अगले सिंक पर आपके परिवार के साथ साझा होगा। | পরের সিঙ্কে আপনার পরিবারের সঙ্গে শেয়ার হবে। |
| app.colors.violet / pink / orange / gold / green / teal / blue / slate (for #7c3aed #db2777 #ea580c #d4a017 #16a34a #0891b2 #2563eb #475569) | Violet / Pink / Orange / Gold / Green / Teal / Blue / Slate | बैंगनी / गुलाबी / नारंगी / सुनहरा / हरा / फ़िरोज़ी / नीला / स्लेटी | বেগুনি / গোলাপি / কমলা / সোনালি / সবুজ / ফিরোজা / নীল / স্লেট |
| feedback.tooShort | Please write at least 3 characters. | कृपया कम से कम 3 अक्षर लिखें। | অনুগ্রহ করে অন্তত ৩টি অক্ষর লিখুন। |
| kundli.someoneElse | Someone else | कोई और | অন্য কেউ |

Also edit `freezeReady` and `freezeUsed` to remove "❄️ " in all three files.

---

## Batch 7: Reliability and backend (no UI-file overlap; can run in parallel with Batches 1–6 if a second engineer is available)

### 7.1 Error boundaries and data validation

**Merges:** system-7, and the client-error part of system-12. **Effort:** M.

- `app/[locale]/error.js` (client):
  - Cosmic glass card with `errors.title`, `errors.body`, "Try again" calling `reset()` and "Reload" calling `location.reload()`.
  - If `/ChunkLoadError|Loading chunk/` matches and `sessionStorage.zs-chunk-reload` is not set, set it and reload once.
  - Call `track('client_error', `${error.name}:${route}`)`.
- `app/global-error.js`: its own `<html><body>` with inline styles and the copy inline in en, hi and bn.
- `validateMember(m)` in `lib/wellness/sync.js`:
  - object
  - `id` string of at most 16 characters
  - `name` string of at most 60 characters
  - `dob` absent or matching `^\d{4}-\d{2}-\d{2}$`
  - `color` matching `^#[0-9a-f]{6}$`i
- Filter with it in `load()`, `importJson()`, `applyRemote` and `mergeShared`. Invalid remote members are **skipped**, never tombstoned and never pushed as deletions. Use the same shape check in `app/api/me/data/route.js` `validShared`.
- A small `components/ErrorReporter.js` in the layout listens for `error` and `unhandledrejection` and sends `track(...)`. Sample it, cap it at 5 per session, and send no message text.
- **Verify:** Seeding `members:[null, …]` renders the styled error page with working retry, not "Application error", and after a reload the store has dropped the null.

Messages: `errors.title` Something went wrong / कुछ गड़बड़ हो गई / কিছু একটা ভুল হয়েছে; `errors.body` Your data is safe on this phone. Please try again. / आपका डेटा इस फ़ोन पर सुरक्षित है। कृपया फिर से कोशिश करें। / আপনার তথ্য এই ফোনে নিরাপদ। অনুগ্রহ করে আবার চেষ্টা করুন।; `errors.retry` Try again / फिर से कोशिश करें / আবার চেষ্টা করুন; `errors.reload` Reload / रीलोड करें / রিলোড করুন.

### 7.2 Sync growth

**Merges:** system-5 (a, c, d). **Effort:** M.

- (a) `sharedPart()` strips `_t` and `_ts` from days older than 60 days, and `_t` is recomputed with `targetsFor` when reading.
- (c) Throw a typed `{code:'too-large'}` error on 413, or on 400 with too-large. Map it in `AccountView.js:91` and `FamilyShare.js:42` to `app.syncTooLarge`: Your history is too large to back up in full. Older days stay on this phone. / आपका इतिहास पूरा बैकअप करने के लिए बहुत बड़ा है। पुराने दिन इस फ़ोन पर ही रहेंगे। / আপনার ইতিহাস পুরোপুরি ব্যাকআপের জন্য খুব বড়। পুরনো দিনগুলি এই ফোনেই থাকবে।
- Also call `track('sync_error', code)`.
- (d) Correct the comments on MAX_BYTES and MAX_CT.
- Part (b), the 400-day window, is deferred; see D7.

### 7.3 Push throughput

**Merges:** system-4, system-12 (stale stat). **Effort:** M.

- Bulk lease: `UPDATE … SET next_at = now() + interval '10 minutes' FROM (SELECT … WHERE next_at <= now() ORDER BY next_at LIMIT 1000 FOR UPDATE SKIP LOCKED) … RETURNING`.
- Compute `nextFor()` **in JS** for each row. That logic stays the single source of DST and weekday rules. Write the results back with one `unnest($ids,$kinds,$nexts)` UPDATE.
- A pool of about 50–100 concurrent `webpush` calls, looping until about 45 s have elapsed.
- `stats.stale` is counted separately from `skipped`. The cron returns 500 only when `stale>0` or `failed/due>0.05`, never on `skipped`.
- Commit `neon/migrations/001_base.sql` with the `push_subscriptions` and `push_reminders` DDL and `CREATE INDEX IF NOT EXISTS push_reminders_next_at ON push_reminders(next_at)`.
- Trigger frequency and jitter are D8.
- **Verify:** On a Neon branch, seed 20k reminders that are due at the same time. One cron invocation sends at least 10k (with a mocked webpush), and `stale` is 0 on the next run.

### 7.4 Cheap rate-limit and ops wins

**Merges:** system-9 (2, 4, 5), system-12 (health). **Effort:** S.

- Move the 2% inline `DELETE` into the push cron.
- FamilySync interval: 180 s with exponential backoff on 429 or error, honouring `Retry-After`. A 429 shows as "retrying", not as `syncError`.
- Log a warning when `RATE_LIMIT_SECRET` is missing in production.
- `/api/health`: cache the DB probe in module scope for 30 s.

### 7.5 Message payload trim

**Merges:** system-3 step 2. **Effort:** M.

- Grep `useTranslations('…')` across `components/**`. Pass `pick(messages, usedNamespaces)` to the root provider.
- **Verify:** all 3 locales on every route have no `MISSING_MESSAGE` console errors, and the RSC for `/signs/leo` drops by about 60 KB.

---

## Order of work (impact ÷ effort)

| # | Item | Effort | Why first |
|---|---|---|---|
| 1 | 0.1 API cache privacy | S | privacy defect |
| 2 | 0.2 + 0.3 precache diet, inlineCss | S | 50 MB on prepaid data; 3× CSS per tap |
| 3 | 1.1 focus, 1.2 reduce motion | S | WCAG failures on every page |
| 4 | 3.2 desktop navbar | M | header controls unreachable on desktop |
| 5 | 1.3, 1.4 pressed and targets | S | native feel on every tap |
| 6 | 2.1–2.6 visual system | S–M | one tint, one material, one button font |
| 7 | 3.1 layout (theme, cookie, footer, live region) | S | language redirect bug, status bar seam |
| 8 | 3.3 + 3.4 + 3.5 phone nav model | M+M | must ship together |
| 9 | 6.1, 6.5, 6.4 Today rows, MemberSheet, Family | S–M | core daily loop |
| 10 | 5.1, 5.3, 5.4, 5.5, 5.6 | S | quick polish |
| 11 | 4.1 PageHeader, 2.7 offsets | M | consistency |
| 12 | 6.2, 6.3, 6.6–6.9 | S–M | |
| 13 | 5.2 SignGlyph, 5.7 dates, 5.8 StarField | M | |
| 14 | 0.4 headers, 7.1–7.5 | S–M | backend and robustness |

### Regression harness

Add one `scripts/hig-check.mjs` (Playwright) that runs the per-item checks above across en, hi and bn at 390×844 and 1280×800:

- overflow
- tap-target scan
- focus scan
- `getAnimations` under reduce
- axe
- CLS
- single `.btn-gold` per viewport
- SW cache contents

---

## Product decisions needed from the owner

Each has a recommended default.

- **D1. Tab set.** Replace the Awards tab with Explore (a new `/explore` hub). Achievements moves to the Today pill, the Account row and the desktop account menu. *Default: yes.*
- **D2. Gold "Today" pill in the desktop header.** *Default: make it a plain link*, so there is one gold primary per screen. Keep the pill only if Today is the growth funnel you want to push.
- **D3. Badges earned before opening Today.** *Default: an inline "New badge · View" banner that opens the confetti sheet on tap* instead of an automatic modal 2 s after load.
- **D4. Install banner rules.** *Default:* show from the second visit or after the first ritual or profile; re-show 30 days after dismissal.
- **D5. Undo for member removal.** It needs a `restoreMember` store action that re-inserts with the same id and restores logs, plans and badges, **and** deletion sync held back until the undo window closes, so the tombstone never reaches family devices. *Default: ship ConfirmSheet now; undo as a follow-up only if wanted.*
- **D6. Delete `public/planets` (17 MB) and `public/res` (4.3 MB).** No app code references them. Confirm that no external link, blog post or social card points to them.
- **D7. Sync history policy.** Options: raise MAX_BYTES to 2 MB as a stopgap, and/or adopt a 400-day shared window. The window requires badge and streak aggregates to sync first.
- **D8. Push cron.** Running every minute raises cost. Per-device 0–10 min jitter on the 07:30 default changes the time users see. *Default:* run every minute, no jitter.
- **D9. Dark-only.** Deleting ThemeToggle confirms there will be no light theme. *Default: yes.*
- **D10. CSP.** Ship report-only for one release, then enforce. Who watches the reports?

## Deliberately deferred

- **Full type-token migration (type-5)** beyond the tokens and the files already being touched. It is a site-wide reflow for little user gain; snap values as files change.
- **Raising body text to 17px (type-5).** 16px is the web standard, and iOS point sizes do not map 1:1 to CSS pixels.
- **Hex-to-token palette migration and logo recolour (visual-6).** This is brand design work and needs a designer.
- **Light theme.** Out of scope given D9.
- **Hide-on-scroll top bar (nav-2 optional).** Revisit after the compact bar ships.
- **Fallback font-metric tuning (motion-5).** Wait until the navbar fix removes most of the shift. If CLS stays above 0.02, generate the metrics with fontaine; don't hand-tune them.
- **Bootstrap SCSS subset and Font Awesome subset (system-3 step 3).** High effort. Do it after 0.3 and 7.5 to see what remains.
- **Actor-keyed rate limits, merging getUser with getData, and WAF (system-9 points 1 and 3).** Only matters at scale. 7.4 covers the cheap parts.
- **Nonce-based CSP.** After the report-only period.
- **Feedback email/WhatsApp segmented control (interact-11 optional).**
- **Auto-focusing h1 after every route change (a11y-9).** Rejected. The Next.js route announcer already covers it, and it would steal focus.
- **Focusing the ZodiacFinder result (interact-10).** Rejected. The live region already announces it, and focusing would make it speak twice.
- **`.app-section-title` font change (type-2).** Rejected as a matter of taste.
- **`100dvh` (motion-12).** Rejected in favour of `svh`.
- **Global `.btn-cosmic` find-and-replace.** Rejected. Call sites are changed one by one in 5.3.
- **`localeDetection:false` (a11y-5 alternative).** Rejected. The cookie sync keeps first-visit Accept-Language detection.

## Key files

- /home/user/zodiac/app/globals.css
- /home/user/zodiac/next.config.js
- /home/user/zodiac/app/[locale]/layout.js
- /home/user/zodiac/components/Navbar.js
- /home/user/zodiac/components/TabBar.js
- /home/user/zodiac/components/wellness/TodayView.js
- /home/user/zodiac/components/wellness/FamilyView.js
- /home/user/zodiac/components/wellness/MemberSheet.js
- /home/user/zodiac/lib/wellness/store.js
- /home/user/zodiac/lib/push/server.js
- /home/user/zodiac/messages/en.json
- /home/user/zodiac/messages/hi.json
- /home/user/zodiac/messages/bn.json