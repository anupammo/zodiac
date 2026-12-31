// Browser smoke test against the production build (run `npm run build` first).
//
//   npm run test:e2e                      starts `next start` on PORT (default 4174)
//   BASE=http://localhost:4100 npm run test:e2e   uses a server that is already running
//
// Needs the `playwright` package and a Chromium for it. It is not a dependency of the app:
// CI installs it on the fly (see .github/workflows/ci.yml); locally a global install works.
// Checks: key pages answer 200 with their main heading, no console errors, no page errors and
// no failed same-origin requests, also with service workers blocked; unknown pages answer 404.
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

const PAGES = ['/', '/signs/leo', '/horoscope', '/panchang', '/today', '/hi', '/hi/horoscope', '/bn/signs/leo']
const NO_SW_PAGES = ['/', '/signs/leo', '/today']
const NOT_FOUND = ['/zz-nope', '/signs/zz-nope', '/hi/zz-nope', '/bn/signs/zz-nope']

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
