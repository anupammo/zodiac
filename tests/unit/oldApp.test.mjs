// The old app's "get the new app" card (lib/pwa/oldApp.js, docs/MOVE.md): shown on the canonical
// address only when the app installed from the old address opened this page outside its scope.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  launchSignal, withoutMark, runsAsApp, oldAppState, isOldAppView,
  OLD_APP_SNOOZE_MS, OLD_APP_RECENT_MS, APP_DISPLAY_MODES,
} from '@/lib/pwa/oldApp.js'
import { markOldApp, platformOf, MARK } from '@/lib/pwa/oldAppMark.js'
import { APP_SOURCES, VIA_PARAM, VIA_OLD } from '@/lib/pwa/oldApp.js'

const LEGACY = 'https://zodiac-ruddy.vercel.app'
const NOW = Date.parse('2027-01-01T10:00:00Z')
const base = { canonical: true, asApp: false, signal: 'app', remembered: false, recentAt: 0, newAppSeen: false, dismissedAt: 0, now: NOW }
const state = (over = {}) => oldAppState({ ...base, ...over })
const SHOW = { oldApp: true, show: true, newApp: false }
const HIDE = { oldApp: true, show: false, newApp: false }
const NONE = { oldApp: false, show: false, newApp: false }

test('oldAppMark: the same markers as oldApp', () => {
  assert.deepEqual(MARK, { APP_SOURCES, VIA_PARAM, VIA_OLD })
})

test('markOldApp: the old address marks an app launch it sends on (middleware, silent redirect)', () => {
  assert.equal(markOldApp('?source=pwa'), '?source=pwa&via=old')
  assert.equal(markOldApp('?source=pwa-shortcut&x=1'), '?source=pwa-shortcut&x=1&via=old')
  // Running as the old app (only the old address, inside its scope, can tell) marks any page.
  assert.equal(markOldApp('', true), '?via=old')
  assert.equal(markOldApp('?a=b', true), '?a=b&via=old')
  // Already marked: unchanged, never twice.
  assert.equal(markOldApp('?source=pwa&via=old'), '?source=pwa&via=old')
  // Ordinary visits (a bookmark of the old address, a search result) keep their query as it is.
  for (const s of ['', '?x=1', '?source=whatsapp', '?move=1', '?utm_source=pwa']) assert.equal(markOldApp(s), s, s)
  assert.equal(markOldApp(undefined), '')
})

test('withoutMark: drops only our marker', () => {
  assert.equal(withoutMark('?source=pwa&via=old'), '?source=pwa')
  assert.equal(withoutMark('?via=old'), '')
  assert.equal(withoutMark('?a=1&via=old&b=2'), '?a=1&b=2')
  assert.equal(withoutMark('?via=other'), '?via=other')
  assert.equal(withoutMark(''), '')
})

test('launchSignal: the old address\'s marker says "old app" whatever else', () => {
  assert.equal(launchSignal('?source=pwa&via=old', 'https://l.wl.co/', LEGACY), 'old')
  assert.equal(launchSignal('?via=old', '', LEGACY), 'old')
})

test('launchSignal: an icon or shortcut launch (no referrer, or the WebAPK\'s, or the old address\'s)', () => {
  assert.equal(launchSignal('?source=pwa', '', LEGACY), 'app')
  assert.equal(launchSignal('?source=pwa-shortcut', '', LEGACY), 'app')
  assert.equal(launchSignal('?x=1&source=pwa', undefined, LEGACY), 'app')
  assert.equal(launchSignal('source=pwa', '', LEGACY), 'app')
  assert.equal(launchSignal('?source=pwa', `${LEGACY}/`, LEGACY), 'app')
  assert.equal(launchSignal('?source=pwa', `${LEGACY}/hi?source=pwa`, LEGACY), 'app')
  assert.equal(launchSignal('?source=pwa', 'android-app://org.chromium.webapk.a1b2c3', LEGACY), 'app')
  assert.equal(launchSignal('', 'android-app://org.chromium.webapk.a1b2c3', LEGACY), 'app')
  assert.equal(launchSignal('', 'android-app://org.chromium.webapk', LEGACY), 'app')
})

test('launchSignal: a shared or bookmarked ?source=pwa link opened from elsewhere is an ordinary visit', () => {
  for (const ref of ['https://l.wl.co/', 'https://www.google.com/', 'android-app://com.google.android.gm/', 'https://zodiac-ruddy.vercel.app.evil.test/']) {
    assert.equal(launchSignal('?source=pwa', ref, LEGACY), null, ref)
  }
})

test('launchSignal: anything else is an ordinary visit', () => {
  for (const [search, ref] of [['', ''], [undefined, undefined], ['?source=whatsapp', ''], ['?source=PWA', ''], ['?source=pwa2', ''],
    ['?utm_source=pwa', ''], ['?source=', ''], ['?via=new', ''], ['', 'https://www.google.com/'], ['', 'android-app://com.google.android.gm/'],
    ['', 'https://zodiac-ruddy.vercel.app/?source=pwa']]) {
    assert.equal(launchSignal(search, ref, LEGACY), null, `${search} ${ref}`)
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
  assert.deepEqual(state(), SHOW)
  assert.deepEqual(state({ signal: 'old' }), SHOW)
})

test('oldAppState: the old address\'s marker wins over a display mode that claims to be an app', () => {
  // If the old WebAPK\'s out-of-scope view (or an iOS web clip) still reports standalone.
  assert.deepEqual(state({ signal: 'old', asApp: true }), SHOW)
  assert.deepEqual(state({ signal: null, remembered: true, asApp: true }), SHOW)
})

test('oldAppState: remembered for the tab, so client navigations and reloads keep it', () => {
  assert.deepEqual(state({ signal: null, remembered: true }), SHOW)
})

test('oldAppState: Chrome proper, within a day of the old app opening here ("Open in Chrome")', () => {
  assert.deepEqual(state({ signal: null, recentAt: NOW - 60_000 }), SHOW)
  assert.deepEqual(state({ signal: null, recentAt: NOW - OLD_APP_RECENT_MS }), NONE)
  assert.deepEqual(state({ signal: null, recentAt: NOW + 60_000 }), NONE)
  assert.equal(OLD_APP_RECENT_MS, 24 * 60 * 60 * 1000)
  // The new app, standalone, right after: never the card, whatever the recent flag says.
  assert.deepEqual(state({ signal: null, recentAt: NOW - 60_000, asApp: true }), { ...NONE, newApp: true })
})

test('oldAppState: no app launch, nothing (an ordinary visit)', () => {
  assert.deepEqual(state({ signal: null }), NONE)
})

test('oldAppState: running as an installed app with no old-app mark is the new app', () => {
  assert.deepEqual(state({ asApp: true }), { ...NONE, newApp: true })
  assert.deepEqual(state({ asApp: true, signal: null }), { ...NONE, newApp: true })
})

test('oldAppState: never on an old address (it has its own "We\'ve moved" sheet)', () => {
  assert.deepEqual(state({ canonical: false }), NONE)
  assert.deepEqual(state({ canonical: false, signal: 'old' }), NONE)
  assert.deepEqual(state({ canonical: false, asApp: true }), NONE)
})

test('oldAppState: once the new app has run on this device, the old icon never shows it', () => {
  assert.deepEqual(state({ newAppSeen: true }), HIDE)
  assert.deepEqual(state({ newAppSeen: true, signal: 'old' }), HIDE)
})

test('oldAppState: a close lasts 7 days, then it may show again', () => {
  assert.deepEqual(state({ dismissedAt: NOW - 1000 }), HIDE)
  assert.deepEqual(state({ dismissedAt: NOW - OLD_APP_SNOOZE_MS + 1 }), HIDE)
  assert.deepEqual(state({ dismissedAt: NOW - OLD_APP_SNOOZE_MS }), SHOW)
  assert.equal(OLD_APP_SNOOZE_MS, 7 * 24 * 60 * 60 * 1000)
  // A close stamped in the future (a clock that was wrong) doesn't hide it for good.
  assert.deepEqual(state({ dismissedAt: NOW + 60_000 }), SHOW)
  // Garbage in storage counts as never closed.
  for (const v of [0, NaN, -5, 'x', null, undefined]) assert.equal(state({ dismissedAt: v }).show, true, String(v))
})

test('platformOf: iOS, Android, or a desktop app window', () => {
  assert.equal(platformOf('Mozilla/5.0 (Linux; Android 14; SM-A145F) Chrome/131', false), 'android')
  assert.equal(platformOf('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)', true), 'ios')
  assert.equal(platformOf('Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131', false), 'desktop')
  assert.equal(platformOf('Mozilla/5.0 (X11; Linux x86_64) Chrome/131', false), 'desktop')
  assert.equal(platformOf(undefined, false), 'desktop')
})

test('isOldAppView: false on the server', () => {
  assert.equal(isOldAppView(true), false)
})

test('isOldAppView: reads the live page (URL, referrer, display mode, this tab\'s and this device\'s memory)', () => {
  const page = ({ search = '', referrer = '', standalone = false, mode = 'browser', session = null, local = {} }) => {
    globalThis.window = {
      matchMedia: (q) => ({ matches: q === `(display-mode: ${mode})` }),
      navigator: { standalone },
      location: { search },
      sessionStorage: { getItem: (k) => (k === 'zs-oldapp' ? session : null) },
      localStorage: { getItem: (k) => local[k] ?? null },
    }
    globalThis.document = { referrer }
  }
  try {
    page({ search: '?source=pwa' }); assert.equal(isOldAppView(true, LEGACY), true)
    assert.equal(isOldAppView(false, LEGACY), false)
    page({ search: '?source=pwa', mode: 'standalone' }); assert.equal(isOldAppView(true, LEGACY), false)
    page({ search: '?source=pwa', standalone: true }); assert.equal(isOldAppView(true, LEGACY), false)
    page({ search: '?source=pwa&via=old', mode: 'standalone' }); assert.equal(isOldAppView(true, LEGACY), true)
    page({ search: '?source=pwa', referrer: 'https://l.wl.co/' }); assert.equal(isOldAppView(true, LEGACY), false)
    page({ referrer: 'android-app://org.chromium.webapk.x' }); assert.equal(isOldAppView(true, LEGACY), true)
    page({ session: '1' }); assert.equal(isOldAppView(true, LEGACY), true)
    page({ local: { 'zs-oldapp-seen': String(Date.now() - 1000) } }); assert.equal(isOldAppView(true, LEGACY), true)
    // Storage that throws reads as empty.
    globalThis.window.localStorage = { getItem: () => { throw new Error('blocked') } }
    globalThis.window.sessionStorage = globalThis.window.localStorage
    assert.equal(isOldAppView(true, LEGACY), false)
    page({}); assert.equal(isOldAppView(true, LEGACY), false)
  } finally {
    delete globalThis.window
    delete globalThis.document
  }
})
