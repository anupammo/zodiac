// The old app's "get the new app" card (lib/pwa/oldApp.js, docs/MOVE.md): shown on the canonical
// address only when the app installed from the old address opened this page outside its scope.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { launchedFromApp, runsAsApp, oldAppState, isOldAppView, OLD_APP_SNOOZE_MS, APP_DISPLAY_MODES } from '@/lib/pwa/oldApp.js'

const NOW = Date.parse('2027-01-01T10:00:00Z')
const base = { canonical: true, asApp: false, launched: true, remembered: false, newAppSeen: false, dismissedAt: 0, now: NOW }
const state = (over = {}) => oldAppState({ ...base, ...over })

test('launchedFromApp: the manifests\' start_url and shortcut markers, and a WebAPK referrer', () => {
  assert.equal(launchedFromApp('?source=pwa', ''), true)
  assert.equal(launchedFromApp('?source=pwa-shortcut', ''), true)
  assert.equal(launchedFromApp('?x=1&source=pwa', ''), true)
  assert.equal(launchedFromApp('source=pwa', ''), true)
  assert.equal(launchedFromApp('', 'android-app://org.chromium.webapk.a1b2c3'), true)
  assert.equal(launchedFromApp('', 'android-app://org.chromium.webapk'), true)
})

test('launchedFromApp: anything else is an ordinary visit', () => {
  for (const [search, ref] of [['', ''], [undefined, undefined], ['?source=whatsapp', ''], ['?source=PWA', ''], ['?source=pwa2', ''],
    ['?utm_source=pwa', ''], ['?source=', ''], ['', 'https://www.google.com/'], ['', 'android-app://com.google.android.gm/'],
    ['', 'https://zodiac-ruddy.vercel.app/?source=pwa']]) {
    assert.equal(launchedFromApp(search, ref), false, `${search} ${ref}`)
  }
})

test('runsAsApp: every installed display mode, and iOS home-screen apps', () => {
  for (const mode of APP_DISPLAY_MODES) assert.equal(runsAsApp((m) => m === mode), true, mode)
  assert.deepEqual(APP_DISPLAY_MODES, ['standalone', 'minimal-ui', 'fullscreen', 'window-controls-overlay'])
  assert.equal(runsAsApp(() => false, true), true)
  assert.equal(runsAsApp(() => false), false)
  assert.equal(runsAsApp(() => false, undefined), false)
  assert.equal(runsAsApp((m) => m === 'browser'), false)
  // A browser that throws on a query it doesn't know is not an app.
  assert.equal(runsAsApp(() => { throw new Error('unsupported') }), false)
})

test('oldAppState: launched from the old app in a browser view on the canonical address shows the card', () => {
  assert.deepEqual(state(), { oldApp: true, show: true })
})

test('oldAppState: remembered for the tab, so client navigations and reloads keep it', () => {
  assert.deepEqual(state({ launched: false, remembered: true }), { oldApp: true, show: true })
})

test('oldAppState: no app launch, nothing (an ordinary visit)', () => {
  assert.deepEqual(state({ launched: false }), { oldApp: false, show: false })
})

test('oldAppState: running as an installed app (the new app) never shows it', () => {
  assert.deepEqual(state({ asApp: true }), { oldApp: false, show: false })
  assert.deepEqual(state({ asApp: true, remembered: true }), { oldApp: false, show: false })
})

test('oldAppState: never on an old address (it has its own "We\'ve moved" sheet)', () => {
  assert.deepEqual(state({ canonical: false }), { oldApp: false, show: false })
})

test('oldAppState: once the new app has run on this device, the old icon never shows it', () => {
  assert.deepEqual(state({ newAppSeen: true }), { oldApp: true, show: false })
})

test('oldAppState: a close lasts 7 days, then it may show again', () => {
  assert.deepEqual(state({ dismissedAt: NOW - 1000 }), { oldApp: true, show: false })
  assert.deepEqual(state({ dismissedAt: NOW - OLD_APP_SNOOZE_MS + 1 }), { oldApp: true, show: false })
  assert.deepEqual(state({ dismissedAt: NOW - OLD_APP_SNOOZE_MS }), { oldApp: true, show: true })
  assert.equal(OLD_APP_SNOOZE_MS, 7 * 24 * 60 * 60 * 1000)
  // A close stamped in the future (a clock that was wrong) doesn't hide it for good.
  assert.deepEqual(state({ dismissedAt: NOW + 60_000 }), { oldApp: true, show: true })
  // Garbage in storage counts as never closed.
  for (const v of [0, NaN, -5, 'x', null, undefined]) assert.equal(state({ dismissedAt: v }).show, true, String(v))
})

test('isOldAppView: false on the server', () => {
  assert.equal(isOldAppView(true), false)
})

test('isOldAppView: reads the live page (URL, referrer, display mode, this tab\'s memory)', () => {
  const page = ({ search = '', referrer = '', standalone = false, mode = 'browser', session = null }) => {
    globalThis.window = {
      matchMedia: (q) => ({ matches: q === `(display-mode: ${mode})` }),
      navigator: { standalone },
      location: { search },
      sessionStorage: { getItem: (k) => (k === 'zs-oldapp' ? session : null) },
    }
    globalThis.document = { referrer }
  }
  try {
    page({ search: '?source=pwa' }); assert.equal(isOldAppView(true), true)
    assert.equal(isOldAppView(false), false)
    page({ search: '?source=pwa', mode: 'standalone' }); assert.equal(isOldAppView(true), false)
    page({ search: '?source=pwa', standalone: true }); assert.equal(isOldAppView(true), false)
    page({ referrer: 'android-app://org.chromium.webapk.x' }); assert.equal(isOldAppView(true), true)
    page({ session: '1' }); assert.equal(isOldAppView(true), true)
    page({}); assert.equal(isOldAppView(true), false)
  } finally {
    delete globalThis.window
    delete globalThis.document
  }
})
