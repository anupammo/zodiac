// The app installed from the old address (docs/MOVE.md "The old app on the canonical address").
// A WebAPK (or iOS home-screen app) of zodiac-ruddy.vercel.app still opens its start_url there;
// the old address then sends it here, which is outside the old app's scope, so Android draws
// the page under a browser bar (close, title, address) instead of full screen. Nothing the page
// does can take that bar away: the way out is installing the app again from this address.
//
// Pure and tiny: components/pwa/OldAppGate.js (every page) and components/InstallPrompt.js use it.
// The old address's side (marking the launches it sends here) is ./oldAppMark.js.

/** The start_url and shortcut markers of our manifests (app/manifests/[file]/route.js). */
export const APP_SOURCES = ['pwa', 'pwa-shortcut']
/** Display modes an installed app runs in. A real install of the new app is one of these. */
export const APP_DISPLAY_MODES = ['standalone', 'minimal-ui', 'fullscreen', 'window-controls-overlay']
/**
 * `?via=old`: added by the old address when it sends an app launch here (middleware.js 308,
 * lib/move/client.js silent redirect). Only the old address adds it, so it says "the old app"
 * whatever the display mode reports (the old app's out-of-scope view may still claim standalone).
 */
export const VIA_PARAM = 'via'
export const VIA_OLD = 'old'

/** sessionStorage: this tab was opened by the old app (kept through client navigations and reloads). */
export const OLD_APP_SESSION = 'zs-oldapp'
/** sessionStorage: "shown" was counted in this tab. */
export const OLD_APP_COUNTED = 'zs-oldapp-counted'
/** localStorage: when the old app last opened here (ms), so Chrome proper ("Open in Chrome") still shows the steps. */
export const OLD_APP_SEEN = 'zs-oldapp-seen'
/** localStorage: when the card was last closed (ms). */
export const OLD_APP_DISMISSED = 'zs-oldapp-dismissed'
/** localStorage: the new app has run on this device (a standalone launch with no old-app marker, or appinstalled). */
export const NEW_APP_SEEN = 'zs-newapp'
export const OLD_APP_SNOOZE_MS = 7 * 24 * 60 * 60 * 1000
export const OLD_APP_RECENT_MS = 24 * 60 * 60 * 1000

const parseQuery = (search) => { try { return new URLSearchParams(search || '') } catch { return new URLSearchParams() } }
const WEBAPK = /^android-app:\/\/org\.chromium\.webapk/i

/** `search` without our `via=old` marker ('' or '?…'), for the address bar once it was read. */
export function withoutMark(search) {
  const q = parseQuery(search)
  if (q.get(VIA_PARAM) !== VIA_OLD) return search || ''
  q.delete(VIA_PARAM)
  const s = q.toString()
  return s ? `?${s}` : ''
}

/**
 * How this page load was launched:
 * - 'old': the old address marked it (`via=old`), so it is the old app.
 * - 'app': an app icon or shortcut (`source=pwa` / `pwa-shortcut`) with no referrer, the
 *   WebAPK's or the old address's: an icon launch. A link carrying the query, shared or
 *   bookmarked and opened from another app or page, has that page's referrer and is not one.
 *   So is an `android-app://org.chromium.webapk…` referrer alone.
 * - null: an ordinary visit.
 */
export function launchSignal(search, referrer, legacyOrigin = '') {
  const q = parseQuery(search)
  if (q.get(VIA_PARAM) === VIA_OLD) return 'old'
  const ref = String(referrer || '')
  if (WEBAPK.test(ref)) return 'app'
  if (!APP_SOURCES.includes(q.get('source'))) return null
  const legacy = String(legacyOrigin || '')
  return ref === '' || (legacy && (ref === legacy || ref.startsWith(`${legacy}/`))) ? 'app' : null
}

/** Whether the page runs as an installed app: `matches(mode)` answers a display-mode query. */
export function runsAsApp(matches, iosStandalone = false) {
  if (iosStandalone === true) return true
  return APP_DISPLAY_MODES.some((m) => { try { return Boolean(matches(m)) } catch { return false } })
}

/**
 * Decides the card. All inputs are plain values, so the rule is unit-tested
 * (tests/unit/oldApp.test.mjs):
 * - canonical: this is the canonical host (lib/move/host.js isCanonicalHost)
 * - asApp: the page runs as an installed app (runsAsApp)
 * - signal: launchSignal ('old' | 'app' | null)
 * - remembered: an earlier load in this tab was detected (OLD_APP_SESSION)
 * - recentAt: when the old app last opened on this device (OLD_APP_SEEN, ms)
 * - newAppSeen: the new app has run on this device (NEW_APP_SEEN)
 * - dismissedAt: when the card was closed (ms, 0 or NaN for never); now: the clock (ms)
 * Returns { oldApp, show, newApp }: oldApp means "this tab is the old app's view, or Chrome
 * right after it" (remember it, and keep the generic install banner away); show means draw the
 * card; newApp means "this is the new app running" (remember that for the device).
 */
export function oldAppState({ canonical, asApp, signal, remembered, recentAt, newAppSeen, dismissedAt, now, snoozeMs = OLD_APP_SNOOZE_MS, recentMs = OLD_APP_RECENT_MS }) {
  const none = { oldApp: false, show: false, newApp: false }
  // On the old address (which has its own "We've moved" sheet): never.
  if (!canonical) return none
  // The old address marked this tab: the old app, whatever its display mode says.
  const marked = signal === 'old' || Boolean(remembered)
  // Running as an app with no such mark: the new app, installed from here.
  if (asApp && !marked) return { ...none, newApp: true }
  const seen = Number(recentAt)
  const recent = seen > 0 && now - seen >= 0 && now - seen < recentMs
  const oldApp = marked || signal === 'app' || recent
  if (!oldApp) return none
  // The new app is already on this device: nothing to install.
  if (newAppSeen) return { ...none, oldApp }
  const at = Number(dismissedAt)
  const snoozed = at > 0 && now - at >= 0 && now - at < snoozeMs
  return { oldApp, show: !snoozed, newApp: false }
}

const read = (s, k) => { try { return window[s].getItem(k) } catch { return null } }

/** The live page's inputs for oldAppState (browser only). */
export function liveInputs(canonical, legacyOrigin = '') {
  return {
    canonical,
    asApp: runsAsApp((m) => window.matchMedia(`(display-mode: ${m})`).matches, window.navigator.standalone),
    signal: launchSignal(window.location.search, document.referrer, legacyOrigin),
    remembered: read('sessionStorage', OLD_APP_SESSION) === '1',
    recentAt: Number(read('localStorage', OLD_APP_SEEN)) || 0,
    newAppSeen: read('localStorage', NEW_APP_SEEN) === '1',
    dismissedAt: Number(read('localStorage', OLD_APP_DISMISSED)) || 0,
    now: Date.now(),
  }
}

/**
 * Whether this tab is the old app's view (or Chrome right after it), from the live page. For
 * components/InstallPrompt.js: there the old-app card offers the install, so the generic
 * banner never shows beside it (even once the card is closed). Safe on the server (false).
 */
export function isOldAppView(canonical, legacyOrigin = '') {
  if (typeof window === 'undefined' || !canonical) return false
  return oldAppState(liveInputs(canonical, legacyOrigin)).oldApp
}
