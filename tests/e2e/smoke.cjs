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
// send (i18n/clientNamespaces.js).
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
const NOT_FOUND = ['/zz-nope', '/signs/zz-nope', '/hi/zz-nope', '/bn/signs/zz-nope', '/sky/zz-nope']
const ROUTES = ['', '/about', '/account', '/achievements', '/compatibility', '/compatibility/invite', '/eclipse', '/explore',
  '/family', '/family/join', '/feedback', '/horoscope', '/kundli', '/move', '/offline', '/panchang', '/privacy', '/signs', '/signs/leo',
  '/sky/makar-sankranti-january-2027', '/sky/mercury-retrograde-february-2027', '/sky/lunar-eclipse-february-2027', '/terms', '/today', '/zz-nope']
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
