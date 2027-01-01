// Browser smoke test against the production build (run `npm run build` first).
//
//   npm run test:e2e                      starts `next start` on PORT (default 4174)
//   BASE=http://localhost:4100 npm run test:e2e   uses a server that is already running
//
// Needs the `playwright` package and a Chromium for it. It is not a dependency of the app:
// CI installs it on the fly (see .github/workflows/ci.yml); locally a global install works.
// Checks: key pages answer 200 with their main heading, no console errors, no page errors and
// no failed same-origin requests, also with service workers blocked; unknown pages answer
// 404. Then every page in all three languages (and Today, Family and Achievements with a
// saved profile) is checked for missing messages: a MISSING_MESSAGE in the console or a raw
// "namespace.key" on screen means a client component reads a namespace its route does not
// send (i18n/clientNamespaces.js). The old app's "get the new app" card (?source=pwa) is checked
// in all three languages, across a client navigation, a reload and a close.
const { spawn } = require('node:child_process')
const path = require('node:path')

let chromium
try {
  ;({ chromium } = require('playwright'))
} catch {
  console.error('playwright is not installed. Install it with: npm i --no-save playwright && npx playwright install chromium')
  process.exit(1)
}

const ROOT = path.resolve(__dirname, '../..')
const PORT = Number(process.env.PORT || 4174)
const BASE = (process.env.BASE || `http://localhost:${PORT}`).replace(/\/$/, '')

const SANKRANTI = '/sky/makar-sankranti-january-2027'
// English pages before the first /hi or /bn one: a visit there sets the language cookie, and
// unprefixed addresses then follow it.
const PAGES = ['/', '/signs/leo', '/horoscope', '/panchang', '/today', SANKRANTI, '/hi', '/hi/horoscope', `/hi${SANKRANTI}`, '/bn/signs/leo', `/bn${SANKRANTI}`]
const NO_SW_PAGES = ['/', '/signs/leo', '/today']
const NOT_FOUND = ['/zz-nope', '/signs/zz-nope', '/hi/zz-nope', '/bn/signs/zz-nope', '/sky/zz-nope',
  '/horoscope/2028', '/horoscope/2027/xyz', '/rashifal/abc', '/hi/rashifal/2026/aries', '/bn/horoscope/2027/zz-nope']
const ROUTES = ['', '/about', '/account', '/achievements', '/compatibility', '/compatibility/invite', '/eclipse', '/explore',
  '/family', '/family/join', '/feedback', '/horoscope', '/kundli', '/move', '/offline', '/panchang', '/privacy', '/signs', '/signs/leo',
  '/sky/makar-sankranti-january-2027', '/sky/mercury-retrograde-february-2027', '/sky/lunar-eclipse-february-2027', '/terms', '/today', '/zz-nope',
  '/horoscope/2027', '/horoscope/2027/aries', '/rashifal/2027', '/rashifal/2027/cancer']
const WITH_PROFILE = ['/today', '/family', '/achievements']
// One saved profile (lib/wellness/store.js), so Today, Family and Achievements draw their full screens.
const PROFILE = JSON.stringify({ version: 2, activeId: 'e2e1', members: [{ id: 'e2e1', name: 'Asha', relation: 'self', dob: '1990-08-10', system: 'tropical', color: '#7c3aed', hidden: [] }], logs: {}, plans: {}, pastPlans: {}, deleted: {}, seenBadges: {} })
const NAMESPACES = Object.keys(require(path.join(__dirname, '../../messages/en.json')))
const RAW_KEY = new RegExp(`(?:^|[\\s(])(?:${NAMESPACES.join('|')})\\.[a-zA-Z][\\w.]*(?=$|[\\s).,:])`, 'm')

async function waitFor(url, ms) {
  const end = Date.now() + ms
  while (Date.now() < end) {
    try {
      const r = await fetch(url)
      if (r.status < 500) return
    } catch {}
    await new Promise((r) => setTimeout(r, 500))
  }
  throw new Error(`server at ${url} did not start within ${ms / 1000}s`)
}

async function main() {
  let server = null
  if (!process.env.BASE) {
    server = spawn(process.execPath, [require.resolve('next/dist/bin/next', { paths: [ROOT] }), 'start', '-p', String(PORT)], {
      cwd: ROOT,
      stdio: ['ignore', 'inherit', 'inherit'],
    })
    server.on('exit', (code) => { if (code) console.error(`next start exited with ${code}`) })
  }
  let failed = 0
  const ok = (pass, name, info = '') => {
    if (!pass) failed++
    console.log(`${pass ? 'ok  ' : 'FAIL'} ${name}${info ? ` ${info}` : ''}`)
  }
  let browser
  try {
    await waitFor(`${BASE}/api/version`, 60_000)
    browser = await chromium.launch({ headless: true })
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } })
    const visit = async (context, p, label = '') => {
      const page = await context.newPage()
      const problems = []
      page.on('console', (m) => { if (m.type() === 'error') problems.push(`console: ${m.text()}`) })
      page.on('pageerror', (e) => problems.push(`pageerror: ${e.message}`))
      page.on('response', (r) => { if (r.url().startsWith(BASE) && r.status() >= 400) problems.push(`${r.status()} ${r.url().slice(BASE.length)}`) })
      page.on('requestfailed', (r) => {
        const why = r.failure()?.errorText || ''
        // Prefetches cut short by the next navigation are not failures.
        if (r.url().startsWith(BASE) && !/ERR_ABORTED/.test(why)) problems.push(`failed ${r.url().slice(BASE.length)} ${why}`)
      })
      const res = await page.goto(BASE + p, { waitUntil: 'load' })
      await page.waitForTimeout(2000) // hydration, client data and the service worker's first steps
      const h1 = await page.locator('h1').first().textContent({ timeout: 5000 }).catch(() => '')
      ok(res?.status() === 200, `${label}${p} 200`, `(${res?.status()})`)
      ok(Boolean(h1 && h1.trim()), `${label}${p} has an h1`, h1 ? `"${h1.trim().slice(0, 40)}"` : '')
      ok(problems.length === 0, `${label}${p} no console errors or failed requests`, problems.slice(0, 5).join(' | '))
      await page.close()
    }

    for (const p of PAGES) await visit(ctx, p)

    // Service workers blocked (some privacy modes and embedded browsers): the update and
    // offline code must stay quiet, with no errors.
    const noSw = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' })
    for (const p of NO_SW_PAGES) await visit(noSw, p, '[no service worker] ')
    await noSw.close()

    // Missing messages, every page in every language.
    const pages = []
    for (const lang of ['', '/hi', '/bn']) for (const r of ROUTES) pages.push({ url: `${lang}${r}` || '/', profile: false })
    for (const lang of ['', '/hi', '/bn']) for (const r of WITH_PROFILE) pages.push({ url: `${lang}${r}`, profile: true })
    const msgCtx = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' })
    await msgCtx.addInitScript(([key, value]) => {
      if (sessionStorage.getItem('e2e-profile') === '1') localStorage.setItem(key, value)
      else localStorage.removeItem(key)
    }, ['zodiacsign.wellness', PROFILE])
    for (const { url, profile } of pages) {
      const page = await msgCtx.newPage()
      const missing = []
      page.on('console', (m) => { if (/MISSING_MESSAGE/.test(m.text())) missing.push(m.text().slice(0, 160)) })
      if (profile) await page.addInitScript(() => sessionStorage.setItem('e2e-profile', '1'))
      await page.goto(BASE + url, { waitUntil: 'load' })
      await page.waitForTimeout(1200)
      const text = await page.evaluate(() => document.body.innerText)
      const raw = RAW_KEY.exec(text)
      ok(missing.length === 0 && !raw, `${url}${profile ? ' (with a profile)' : ''} has all its messages`, [...missing.slice(0, 2), raw ? `shows "${raw[0].trim()}"` : ''].filter(Boolean).join(' | '))
      await page.close()
    }
    await msgCtx.close()

    // The Makar Sankranti explainer in each language: canonical, hreflang and share image point at
    // the canonical site, the published IST moment (lib/sky/explainers.js) is in the at-a-glance
    // list, and the page carries its own published date.
    const SITE = 'https://zodiac.anupammondal.in'
    for (const [lang, moment] of [['', 'about 9:10 pm IST'], ['/hi', 'लगभग रात 9:10'], ['/bn', 'আনুমানিক রাত ৯:১০']]) {
      const html = await (await fetch(BASE + lang + SANKRANTI)).text()
      const links = ['en', 'hi', 'bn', 'x-default'].map((h) => `hrefLang="${h}" href="${SITE}${h === 'hi' || h === 'bn' ? `/${h}` : ''}${SANKRANTI}"`)
      const head = [`rel="canonical" href="${SITE}${lang}${SANKRANTI}"`, ...links, `property="og:image" content="${SITE}/og/makar-sankranti-january-2027.png"`]
      const missing = head.filter((x) => !html.includes(x))
      ok(missing.length === 0, `${lang}${SANKRANTI} canonical, hreflang and og:image`, missing.join(' | '))
      const glance = /<dl class="sky-facts[^"]*">([\s\S]*?)<\/dl>/.exec(html)?.[1] || ''
      ok(glance.includes(moment), `${lang}${SANKRANTI} shows the IST moment at a glance`, `("${moment}")`)
      ok(html.includes('"datePublished":"2027-01-01T00:00:00+05:30"'), `${lang}${SANKRANTI} datePublished is its own (2027-01-01)`)
    }

    // The narrowest phones: no sideways scroll on the Sankranti explainer in any language.
    const narrow = await browser.newContext({ viewport: { width: 320, height: 640 }, serviceWorkers: 'block' })
    for (const lang of ['', '/hi', '/bn']) {
      const page = await narrow.newPage()
      await page.goto(BASE + lang + SANKRANTI, { waitUntil: 'load' })
      const w = await page.evaluate(() => document.documentElement.scrollWidth)
      ok(w <= 320, `${lang}${SANKRANTI} fits 320 px`, `(scrollWidth ${w})`)
      await page.close()
    }
    await narrow.close()

    // The New Year 2027 wish (lib/newYear.js): on /, /hi and /bn while India's date is 1–10
    // January 2027, gone otherwise (checked against the real clock, so this holds after the
    // window too). Inside the window: the date form stays on the first phone screen, a close
    // is remembered, and a device clock past the window hides it even on this (stale) page.
    const istDay = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date())
    const nyOn = istDay >= '2027-01-01' && istDay <= '2027-01-10'
    const WISH = { '': 'Happy New Year 2027', '/hi': 'नववर्ष 2027 की शुभकामनाएँ', '/bn': 'নতুন বছর ২০২৭-এর শুভেচ্ছা' }
    for (const [w, h] of [[360, 640], [390, 844]]) {
      const phone = await browser.newContext({ viewport: { width: w, height: h }, serviceWorkers: 'block' })
      for (const lang of ['', '/hi', '/bn']) {
        const page = await phone.newPage()
        await page.goto(BASE + (lang || '/'), { waitUntil: 'load' })
        const wish = page.locator('aside.ny-wish')
        const shown = await wish.isVisible()
        const text = shown ? (await wish.innerText()).replace(/\s+/g, ' ') : ''
        ok(nyOn ? shown && text.includes(WISH[lang]) : !shown, `${lang || '/'} ${w}x${h} New Year wish ${nyOn ? 'shown' : 'absent'} (IST ${istDay})`, text.slice(0, 60))
        const fold = await page.evaluate(() => {
          const cta = document.querySelector('.hf-cta')?.getBoundingClientRect()
          const tab = document.querySelector('.tabbar')?.getBoundingClientRect()
          return { cta: cta && Math.round(cta.bottom), limit: Math.round(tab ? tab.top : innerHeight) }
        })
        ok(fold.cta && fold.cta <= fold.limit, `${lang || '/'} ${w}x${h} date form on the first screen`, `(button ends ${fold.cta}, screen ${fold.limit})`)
        await page.close()
      }
      await phone.close()
    }
    if (nyOn) {
      // Its own context: a close is remembered for every page of the site.
      const closing = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' })
      const page = await closing.newPage()
      await page.goto(BASE + '/', { waitUntil: 'load' })
      const wish = page.locator('aside.ny-wish')
      const hf = page.locator('.hf-cta')
      const before = await hf.boundingBox()
      await page.locator('.ny-close').click()
      ok(!(await wish.isVisible()), '/ New Year wish closes')
      const focused = await page.evaluate(() => document.activeElement?.id)
      ok(focused === 'home-title', '/ closing the wish leaves focus on the headline', `(${focused})`)
      await page.reload({ waitUntil: 'load' })
      ok(!(await wish.isVisible()), '/ New Year wish stays closed after a reload')
      const after = await hf.boundingBox()
      ok(Math.abs((after?.y ?? 0) - (before?.y ?? 0)) < 80, '/ closing the wish moves the form only a little', `(${Math.round(before?.y)} -> ${Math.round(after?.y)})`)
      await page.goto(BASE + '/hi', { waitUntil: 'load' })
      ok(!(await wish.isVisible()), '/hi the wish stays closed in another language')
      // Client-side navigation home never runs the inline script: the component checks too.
      // (Still in Hindi: the visit to /hi set the locale cookie.)
      await page.goto(BASE + '/hi/horoscope', { waitUntil: 'load' })
      await page.locator('a.nav-compact-brand:visible, a.navbar-brand:visible').first().click()
      await page.waitForURL(BASE + '/hi')
      await page.locator('#home-title').waitFor()
      ok((await wish.count()) === 1 && !(await wish.isVisible()), '/hi a closed wish stays closed after client navigation home')
      await closing.close()
    }
    if (nyOn) {
      // Past the window, a stale client payload (router cache, ISR before it revalidates)
      // must not show it either.
      const lateNav = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' })
      const page = await lateNav.newPage()
      await page.clock.setFixedTime(new Date('2027-01-11T00:30:00+05:30'))
      await page.goto(BASE + '/horoscope', { waitUntil: 'load' })
      await page.locator('a.nav-compact-brand:visible, a.navbar-brand:visible').first().click()
      await page.waitForURL(BASE + '/')
      await page.locator('#home-title').waitFor()
      ok((await page.locator('aside.ny-wish').count()) === 1 && !(await page.locator('aside.ny-wish').isVisible()), '/ client navigation past the window hides a stale wish')
      await lateNav.close()
    }
    if (nyOn) {
      // A returning visitor (a remembered sign, in lib/mySign.js's real format): the wish
      // shows, the badge turns into their pill in place, and nothing in the hero moves.
      for (const [w, h, lang] of [[360, 640, ''], [390, 844, '/bn']]) {
        const back = await browser.newContext({ viewport: { width: w, height: h }, serviceWorkers: 'block' })
        await back.addInitScript(() => {
          try { localStorage.setItem('zs.mySign', JSON.stringify({ slug: 'leo', v: 1 })) } catch {}
          window.__cls = 0
          new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput) window.__cls += e.value }).observe({ type: 'layout-shift', buffered: true })
        })
        const page = await back.newPage()
        await page.goto(BASE + (lang || '/'), { waitUntil: 'load' })
        await page.locator('.kit-pill').first().waitFor({ timeout: 8000 }).catch(() => {})
        await page.waitForTimeout(800)
        const r = await page.evaluate(() => ({
          wish: !!document.querySelector('aside.ny-wish')?.checkVisibility(),
          pill: !!document.querySelector('.kit-pill')?.checkVisibility(),
          cls: Math.round(window.__cls * 10000) / 10000,
        }))
        ok(r.wish && r.pill, `${lang || '/'} ${w}x${h} returning visitor sees the wish and their pill`, JSON.stringify(r))
        ok(r.cls < 0.005, `${lang || '/'} ${w}x${h} returning visitor: no layout shift`, `(CLS ${r.cls})`)
        await back.close()
      }
    }
    if (nyOn) {
      const late = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' })
      const page = await late.newPage()
      await page.clock.setFixedTime(new Date('2027-01-11T00:00:00+05:30'))
      await page.goto(BASE + '/', { waitUntil: 'load' })
      ok(!(await page.locator('aside.ny-wish').isVisible()), '/ a page served in the window hides the wish once the clock passes it')
      ok(await page.locator('.hero-badge').first().isVisible(), '/ the hero badge is back when the wish is hidden')
      await late.close()
    }

    // ── The 2027 yearly pages (docs/YEARLY_2027.md) ─────────────────────────────────────
    const YEARLY = ['/horoscope/2027', '/horoscope/2027/aries', '/rashifal/2027', '/rashifal/2027/cancer']
    // A fresh context per language: a visited /hi or /bn page sets the locale cookie, which sends / there.
    for (const lang of ['', '/hi', '/bn']) {
      const yc = await browser.newContext({ viewport: { width: 390, height: 844 } })
      for (const p of YEARLY) await visit(yc, lang + p, '[yearly] ')
      await yc.close()
    }
    // Ready languages: indexable (no noindex). hreflang lists exactly those, x-default English when ready.
    const html = {}
    for (const lang of ['', '/hi', '/bn']) for (const p of [...YEARLY, '/horoscope/2027/leo', '/rashifal/2027/pisces']) html[lang + p] = await (await fetch(BASE + lang + p)).text()
    const isReady = (lang) => !/<meta name="robots" content="noindex/.test(html[`${lang}/horoscope/2027`])
    const ready = ['', '/hi', '/bn'].filter(isReady)
    console.log(`     yearly languages ready: ${ready.map((l) => l || 'en').join(', ') || 'none'}`)
    const gz = (s) => require('node:zlib').gzipSync(s, { level: 9 }).length
    for (const [url, h] of Object.entries(html)) {
      const lang = ['/hi', '/bn'].find((l) => url.startsWith(`${l}/`)) || ''
      const p = url.slice(lang.length)
      ok(h.includes(`rel="canonical" href="${SITE}${lang}${p}"`), `[yearly] ${url} canonical`)
      const langs = [...h.matchAll(/hrefLang="([\w-]+)" href="([^"]+)"/g)].map((m) => [m[1], m[2]])
      const want = ready.map((l) => [l ? l.slice(1) : 'en', `${SITE}${l}${p}`])
      if (ready.includes('')) want.push(['x-default', `${SITE}${p}`])
      ok(JSON.stringify(langs.sort()) === JSON.stringify(want.sort()), `[yearly] ${url} hreflang = ready languages`, JSON.stringify(langs))
      ok(isReady(lang) !== /<meta name="robots" content="noindex/.test(h), `[yearly] ${url} noindex only while its language is not ready`)
      const ld = [...h.matchAll(/<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)].map((m) => { try { return JSON.parse(m[1]) } catch { return null } })
      const types = ld.flatMap((x) => (x?.['@graph'] || [x]).map((n) => n?.['@type'])).flat()
      const need = /\/\d{4}$/.test(p) ? ['CollectionPage', 'ItemList', 'FAQPage', 'BreadcrumbList'] : ['Article', 'FAQPage', 'BreadcrumbList']
      const hasItemList = /"@type":"ItemList"/.test(h)
      ok(ld.length > 0 && !ld.includes(null) && need.every((t) => types.includes(t) || (t === 'ItemList' && hasItemList)), `[yearly] ${url} JSON-LD parses (${need.join(', ')})`, JSON.stringify(types))
      const hub = /\/\d{4}$/.test(p)
      const max = (hub ? (lang ? 65 : 50) : (lang ? 60 : 45)) * 1024
      ok(gz(h) <= max, `[yearly] ${url} HTML ≤ ${max / 1024} kB gzip`, `(${(gz(h) / 1024).toFixed(1)} kB)`)
    }
    // The evergreen entry: a 307 to the current year's hub.
    for (const [from, to] of [['/horoscope/yearly', '/horoscope/2027'], ['/hi/rashifal/yearly', '/hi/rashifal/2027']]) {
      const r = await fetch(BASE + from, { redirect: 'manual' })
      ok(r.status === 307 && (r.headers.get('location') || '').endsWith(to), `${from} 307 → ${to}`, `(${r.status} ${r.headers.get('location')})`)
    }
    // 320 px: no sideways scroll on a hub and a sign page, in every language.
    const narrowY = await browser.newContext({ viewport: { width: 320, height: 640 }, serviceWorkers: 'block' })
    for (const lang of ['', '/hi', '/bn']) for (const p of ['/horoscope/2027', '/rashifal/2027/cancer']) {
      const page = await narrowY.newPage()
      await page.goto(BASE + lang + p, { waitUntil: 'load' })
      const w = await page.evaluate(() => document.documentElement.scrollWidth)
      ok(w <= 320, `[yearly] ${lang}${p} fits 320 px`, `(scrollWidth ${w})`)
      await page.close()
    }
    // 320 px: the energy strips' visible month labels never collide or stop on a halant
    // (a Hindi or Bengali letter cut in half), on a sign page and the hub grid.
    for (const lang of ['', '/hi', '/bn']) for (const p of ['/rashifal/2027/sagittarius', '/horoscope/2027']) {
      const page = await narrowY.newPage()
      await page.goto(BASE + lang + p, { waitUntil: 'load' })
      const bad = await page.evaluate(() => {
        const out = []
        for (const strip of document.querySelectorAll('.ye-strip')) {
          const box = strip.getBoundingClientRect()
          if (!box.width) continue
          const rects = []
          for (const el of strip.querySelectorAll('.ye-m')) {
            if (getComputedStyle(el).visibility === 'hidden') continue
            const r = document.createRange(); r.selectNodeContents(el)
            const t = r.getBoundingClientRect()
            const clip = el.scrollWidth > el.clientWidth + 0.5 && getComputedStyle(el).overflow !== 'visible'
            if (clip || /[\u094d\u09cd]$/u.test(el.textContent)) out.push(`clipped ${el.textContent}`)
            if (t.left < box.left - 12 || t.right > box.right + 12) out.push(`outside ${el.textContent}`)
            rects.push([t.left, t.right, el.textContent])
          }
          for (let i = 1; i < rects.length; i++) if (rects[i][0] < rects[i - 1][1] - 0.5) out.push(`${rects[i - 1][2]}|${rects[i][2]} overlap`)
        }
        return out
      })
      ok(!bad.length, `[yearly] ${lang}${p} energy strip labels readable at 320 px`, bad.slice(0, 4).join(', '))
      await page.close()
    }
    await narrowY.close()
    // The wheel's "today's sky" is sidereal on the Vedic hub: on 5 Jan 2027 the Sun is in
    // Capricorn (tropical) but still in Dhanu (sidereal) until Makar Sankranti on the 14th.
    for (const [p, slug, legend] of [['/horoscope/2027', 'capricorn', 'Tropical zodiac'], ['/rashifal/2027', 'sagittarius', 'Sidereal zodiac (Lahiri)'], ['/hi/rashifal/2027', 'sagittarius', 'निरयण राशिचक्र (लाहिड़ी)']]) {
      const c = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' })
      const page = await c.newPage()
      await page.clock.setFixedTime(new Date('2027-01-05T06:30:00Z'))
      await page.goto(BASE + p, { waitUntil: 'load' })
      const href = await page.waitForSelector('.zw-sun-link', { timeout: 10000 }).then((el) => el.getAttribute('href')).catch(() => null)
      const sys = (await page.textContent('.zw-system'))?.trim()
      ok(href && href.endsWith(`/2027/${slug}`) && sys === legend, `[yearly] ${p} wheel: today's Sun in ${slug}, legend "${legend}"`, `(${href} "${sys}")`)
      await c.close()
    }
    // Vedic sign pages never offer to save or remind the rashi (the app's saved sign is the
    // Western sun sign): they link to the Western calculator instead.
    for (const [p, western] of [['/rashifal/2027/aries', '/horoscope/2027'], ['/hi/rashifal/2027/aries', '/hi/horoscope/2027']]) {
      const h = await (await fetch(BASE + p)).text()
      const keep = h.slice(h.indexOf('id="keep"'), h.indexOf('id="ye-faq"'))
      ok(keep.includes(`href="${western}"`) && !keep.includes('kit-signpush') && !/Remember|याद रखें/.test(keep), `[yearly] ${p} keeps no rashi, links the Western calculator`)
    }
    // The calculator: the home spin reveals the right sign's card (cusps and the Vedic offset),
    // with Reduce Motion on and off; switching the toggle swaps to the other system's card.
    // The finder form has React's event props once it is hydrated.
    const hydrated = (pg) => pg.waitForFunction(() => { const f = document.querySelector('form.hf'); return !!f && Object.keys(f).some((k) => k.startsWith('__reactProps')) }, null, { timeout: 15000 }).catch(() => {})
    const CASES = [
      ['/horoscope/2027', '1990-03-20', 'pisces', '/horoscope/2027/'], ['/horoscope/2027', '1990-03-21', 'aries', '/horoscope/2027/'],
      // Vedic: the sidereal Sun of that year (Mesha Sankranti 14 Apr 1990, 04:00 IST).
      ['/rashifal/2027', '1990-04-13', 'pisces', '/rashifal/2027/'], ['/rashifal/2027', '1990-04-14', 'aries', '/rashifal/2027/'],
      ['/bn/rashifal/2027', '1992-01-14', 'sagittarius', '/bn/rashifal/2027/'],
    ]
    for (const motion of ['reduce', 'no-preference']) {
      const c = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block', reducedMotion: motion })
      for (const [p, date, slug, base] of CASES) {
        const page = await c.newPage()
        const errs = []
        page.on('pageerror', (e) => errs.push(e.message))
        await page.goto(BASE + p, { waitUntil: 'load' })
        await hydrated(page) // a tap before hydration is the browser's own submit
        const chips = await page.locator('.ye-result .ye-pick-chip').count()
        ok(chips === 12 && !(await page.locator('.ye-result .ye-skel').count()), `[calculator ${motion}] ${p} before a date: the twelve signs as links, no skeleton`, `(${chips})`)
        await page.fill('#birth-date', date)
        await page.click('.hf-cta')
        const shown = await page.waitForSelector('.ye-result.is-on', { timeout: 8000 }).then(() => true).catch(() => false)
        const href = shown ? await page.getAttribute('.ye-read', 'href') : null
        const said = await page.textContent('.hf [role="status"]')
        ok(shown && href === `${base}${slug}` && said.trim() && !errs.length, `[calculator ${motion}] ${p} ${date} → ${slug}`, `(${href} "${said.trim()}" ${errs.join('|')})`)
        const ready = shown ? (await page.textContent('.ye-result [role="status"]')).trim() : ''
        ok(ready.length > 0, `[calculator ${motion}] ${p} the landed card is announced`, `("${ready}")`)
        if (date === '1990-03-20') {
          // An invalid date after a reveal takes the old card away (no error beside a result).
          await page.fill('#birth-date', '2031-05-05')
          await page.click('.hf-cta')
          const gone = await page.waitForSelector('.ye-result.is-on', { state: 'detached', timeout: 4000 }).then(() => true).catch(() => false)
          ok(gone && (await page.locator('.hf-error[role="alert"]').count()) === 1, `[calculator ${motion}] ${p} a future date clears the card and shows the error`)
        }
        if (p === '/horoscope/2027' && date === '1990-03-21') {
          await page.click('.hf-toggle button:nth-child(2)')
          await page.waitForFunction(() => document.querySelector('.ye-read')?.getAttribute('href') === '/rashifal/2027/pisces', null, { timeout: 5000 }).catch(() => {})
          ok(await page.getAttribute('.ye-read', 'href') === '/rashifal/2027/pisces', `[calculator ${motion}] toggle to Vedic swaps the card`)
        }
        await page.close()
      }
      // The home hero keeps working exactly as before: its spin lands on the sign's profile link.
      const hc = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block', reducedMotion: motion })
      const home = await hc.newPage()
      await home.goto(BASE + '/', { waitUntil: 'load' })
      await hydrated(home)
      await home.fill('#birth-date', '1990-08-10')
      await home.click('.hf-cta')
      const landed = await home.waitForSelector('.zw.is-landed', { timeout: 8000 }).then(() => true).catch(() => false)
      const homeHref = landed ? await home.getAttribute('.zw-me-link', 'href') : null
      const caption = await home.locator('.zw-caption .zw-today').count()
      ok(landed && homeHref === '/signs/leo' && caption === 1, `[calculator ${motion}] home hero still lands on /signs/leo with its caption`, `(${landed} ${homeHref} ${caption})`)
      await hc.close()
      await c.close()
    }

    // ── The old app's "get the new app" card (components/pwa/OldAppCard.js, docs/MOVE.md) ──
    // The app installed from the old address opens /?source=pwa there and is sent here, outside
    // its scope, where Android draws a browser bar. On the canonical address (localhost counts)
    // with ?source=pwa in an ordinary browser view the card shows; an installed app never sees it.
    const OLD_APP = { '': 'Get the new app for the full-screen experience', '/hi': 'पूरी स्क्रीन वाले अनुभव के लिए नया ऐप लें', '/bn': 'পুরো স্ক্রিনের অভিজ্ঞতার জন্য নতুন অ্যাপটি নিন' }
    const TAB = { '': '/horoscope', '/hi': '/hi/horoscope', '/bn': '/bn/horoscope' }
    const card = (pg) => pg.locator('aside.oa-card')
    const settle = (pg) => pg.waitForTimeout(1200) // hydration, then the lazily loaded card
    for (const lang of ['', '/hi', '/bn']) {
      const oc = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' })
      await oc.addInitScript(() => {
        window.__cls = 0
        new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput) window.__cls += e.value }).observe({ type: 'layout-shift', buffered: true })
      })
      const page = await oc.newPage()
      const errs = []
      page.on('pageerror', (e) => errs.push(e.message))
      page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text().slice(0, 120)) })
      await page.goto(`${BASE}${lang || ''}/?source=pwa`, { waitUntil: 'load' })
      await card(page).waitFor({ timeout: 8000 }).catch(() => {})
      const text = (await card(page).isVisible()) ? (await card(page).innerText()).replace(/\s+/g, ' ') : ''
      ok(text.includes(OLD_APP[lang]), `[old app] ${lang || '/'}?source=pwa shows the card`, `"${text.slice(0, 70)}"`)
      const a11y = await page.evaluate(() => {
        const el = document.querySelector('aside.oa-card')
        const label = el && document.getElementById(el.getAttribute('aria-labelledby'))?.textContent
        const close = el?.querySelector('.oa-close')?.getBoundingClientRect()
        const tab = document.querySelector('.tabbar')?.getBoundingClientRect()
        const box = el?.getBoundingClientRect()
        const cta = document.querySelector('.hf-cta')?.getBoundingClientRect()
        return { ctaClear: !cta || Math.round(cta.bottom) <= Math.round(box?.top ?? 0), label: Boolean(label), close: close && [Math.round(close.width), Math.round(close.height)], name: el?.querySelector('.oa-close')?.getAttribute('aria-label'),
          bottom: box && Math.round(box.bottom), tabTop: tab && Math.round(tab.top), wide: document.documentElement.scrollWidth, cls: Math.round(window.__cls * 10000) / 10000 }
      })
      ok(a11y.label && a11y.name && a11y.close?.[0] >= 44 && a11y.close?.[1] >= 44, `[old app] ${lang || '/'} card is a labelled aside with a 44 px close button`, JSON.stringify(a11y))
      ok(a11y.bottom <= a11y.tabTop && a11y.wide <= 390 && a11y.cls < 0.005, `[old app] ${lang || '/'} card sits above the tab bar, fits, no layout shift`, JSON.stringify(a11y))
      ok(a11y.ctaClear, `[old app] ${lang || '/'} the folded card leaves the date form's button uncovered`, JSON.stringify(a11y))
      ok(!(await page.locator('.pwa-banner').count()), `[old app] ${lang || '/'} no install banner beside the card`)
      // A client navigation (the tab bar) keeps it; the query is gone, the tab remembers.
      await page.locator(`.tabbar a[href="${TAB[lang]}"]`).click()
      await page.waitForURL(BASE + TAB[lang])
      await page.waitForTimeout(500)
      ok(await card(page).isVisible(), `[old app] ${lang || '/'} card survives a client navigation`)
      await page.reload({ waitUntil: 'load' })
      await card(page).waitFor({ timeout: 8000 }).catch(() => {})
      ok(await card(page).isVisible(), `[old app] ${TAB[lang]} card still there after a reload (this tab)`)
      await page.locator('.oa-close').click()
      const focused = await page.evaluate(() => document.activeElement?.id)
      ok(!(await card(page).count()) && focused === 'main', `[old app] ${TAB[lang]} close hides it and keeps focus on the page`, `(${focused})`)
      await page.reload({ waitUntil: 'load' })
      await settle(page)
      ok(!(await card(page).count()), `[old app] ${TAB[lang]} stays closed after a reload`)
      await page.goto(`${BASE}${lang || ''}/?source=pwa`, { waitUntil: 'load' })
      await settle(page)
      ok(!(await card(page).count()), `[old app] ${lang || '/'}?source=pwa stays closed for 7 days`)
      ok(!errs.length, `[old app] ${lang || '/'} no console or page errors`, errs.slice(0, 3).join(' | '))
      await oc.close()
    }
    {
      const oc = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' })
      const page = await oc.newPage()
      await page.goto(`${BASE}/`, { waitUntil: 'load' })
      await settle(page)
      ok(!(await card(page).count()), '[old app] / without ?source=pwa: no card')
      await page.goto(`${BASE}/today?source=pwa-shortcut`, { waitUntil: 'load' })
      await card(page).waitFor({ timeout: 8000 }).catch(() => {})
      ok(await card(page).isVisible(), '[old app] /today?source=pwa-shortcut (an old-app shortcut) shows the card')
      await oc.close()
    }
    {
      // The new app, installed from this address, runs standalone: never the card, and from then
      // on this device's old icon doesn't show it either. (emulateMedia has no display-mode.)
      const oc = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' })
      const app = await oc.newPage()
      await app.addInitScript(() => {
        const real = window.matchMedia.bind(window)
        window.matchMedia = (q) => (/display-mode:\s*standalone/.test(q) ? { matches: true, media: q, onchange: null, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {}, dispatchEvent: () => false } : real(q))
      })
      await app.goto(`${BASE}/?source=pwa`, { waitUntil: 'load' })
      await settle(app)
      ok(!(await card(app).count()), '[old app] standalone display mode (the new app): no card')
      await app.close()
      const tab = await oc.newPage()
      await tab.goto(`${BASE}/?source=pwa`, { waitUntil: 'load' })
      await settle(tab)
      ok(!(await card(tab).count()), '[old app] once the new app ran on this device, the old icon shows no card')
      await oc.close()
    }
    {
      // When the browser offers its install prompt: one tap in the card, and the generic install
      // banner (which would show here for an engaged visitor) stays away.
      const oc = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' })
      await oc.addInitScript(() => { try { localStorage.setItem('pwa-visits', '5') } catch {} })
      const offer = () => {
        window.__prompted = 0
        const e = new Event('beforeinstallprompt', { cancelable: true })
        e.prompt = () => { window.__prompted++ }
        e.userChoice = Promise.resolve({ outcome: 'dismissed' })
        window.dispatchEvent(e)
      }
      const plain = await oc.newPage()
      await plain.goto(`${BASE}/`, { waitUntil: 'load' })
      await settle(plain)
      await plain.evaluate(offer)
      const banner = await plain.locator('.pwa-banner').waitFor({ timeout: 4000 }).then(() => true).catch(() => false)
      ok(banner, '[old app] (control) an engaged visitor with an install prompt gets the install banner')
      await plain.close()
      const page = await oc.newPage()
      await page.goto(`${BASE}/?source=pwa`, { waitUntil: 'load' })
      await card(page).waitFor({ timeout: 8000 }).catch(() => {})
      await page.evaluate(offer)
      const btn = page.locator('.oa-install')
      await btn.waitFor({ timeout: 4000 }).catch(() => {})
      ok(await btn.isVisible() && !(await page.locator('.pwa-banner').count()), '[old app] install prompt: the card offers Install, no second banner')
      await btn.click().catch(() => {})
      ok(await page.evaluate(() => window.__prompted) === 1, '[old app] Install opens the browser\'s install prompt')
      await page.waitForTimeout(300)
      const how = page.locator('.oa-how')
      const folded = !(await page.locator('.oa-steps').isVisible()) && (await how.getAttribute('aria-expanded')) === 'false'
      await how.click()
      ok(folded && (await how.getAttribute('aria-expanded')) === 'true' && (await page.locator('.oa-steps li:visible').count()) === 3 && !(await page.locator('.pwa-banner').count()),
        '[old app] after a declined prompt "How to switch" unfolds the three steps, still no banner')
      await oc.close()
    }

    for (const p of NOT_FOUND) {
      const r = await fetch(BASE + p, { redirect: 'manual' })
      ok(r.status === 404, `${p} 404`, `(${r.status})`)
    }
    await ctx.close()
  } catch (e) {
    failed++
    console.error(e)
  } finally {
    if (browser) await browser.close()
    if (server) server.kill('SIGTERM')
  }
  console.log(failed ? `\n${failed} check(s) failed` : '\nall checks passed')
  process.exit(failed ? 1 : 0)
}

main()
