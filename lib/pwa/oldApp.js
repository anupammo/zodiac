// The app installed from the old address (docs/MOVE.md "The old app on the canonical address").
// A WebAPK (or iOS home-screen app) of zodiac-ruddy.vercel.app still opens its start_url there;
// the old address then sends it here, which is outside the old app's scope, so Android draws
// the page under a browser bar (close, title, address) instead of full screen. Nothing the page
// does can take that bar away: the way out is installing the app again from this address.
//
// Pure and tiny: components/pwa/OldAppGate.js (every page) and components/InstallPrompt.js use it.

/** The start_url and shortcut markers of our manifests (app/manifests/[file]/route.js). */
export const APP_SOURCES = ['pwa', 'pwa-shortcut']
/** Display modes an installed app runs in. A real install of the new app is one of these. */
export const APP_DISPLAY_MODES = ['standalone', 'minimal-ui', 'fullscreen', 'window-controls-overlay']

/** sessionStorage: this tab was opened by the old app (kept through client navigations and reloads). */
export const OLD_APP_SESSION = 'zs-oldapp'
/** sessionStorage: "shown" was counted in this tab. */
export const OLD_APP_COUNTED = 'zs-oldapp-counted'
/** localStorage: when the card was last closed (ms). */
export const OLD_APP_DISMISSED = 'zs-oldapp-dismissed'
/** localStorage: the new app has run on this device (set whenever a page runs as an installed app). */
export const NEW_APP_SEEN = 'zs-newapp'
export const OLD_APP_SNOOZE_MS = 7 * 24 * 60 * 60 * 1000

/**
 * Whether this page load came from an installed app's icon or shortcut: `?source=pwa` /
 * `?source=pwa-shortcut` (kept by the old address's redirect, which preserves the query), or an
 * Android app referrer (a WebAPK launch, when the browser passes it on).
 */
export function launchedFromApp(search, referrer) {
  let source = null
  try { source = new URLSearchParams(search || '').get('source') } catch { /* bad query */ }
  if (APP_SOURCES.includes(source)) return true
  return /^android-app:\/\/org\.chromium\.webapk/i.test(String(referrer || ''))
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
 * - launched: this load came from an app icon or shortcut (launchedFromApp)
 * - remembered: an earlier load in this tab was detected (OLD_APP_SESSION)
 * - newAppSeen: the new app has run on this device (NEW_APP_SEEN)
 * - dismissedAt: when the card was closed (ms, 0 or NaN for never); now: the clock (ms)
 * Returns { oldApp, show }: oldApp means "this tab is the old app's out-of-scope view"
 * (remember it for the tab, and keep the generic install banner away); show means draw the card.
 */
export function oldAppState({ canonical, asApp, launched, remembered, newAppSeen, dismissedAt, now, snoozeMs = OLD_APP_SNOOZE_MS }) {
  // Running full screen, or on the old address (which has its own "We've moved" sheet): never.
  if (!canonical || asApp) return { oldApp: false, show: false }
  const oldApp = Boolean(launched || remembered)
  if (!oldApp) return { oldApp, show: false }
  // The new app is already on this phone: this is only the old icon, and it works.
  if (newAppSeen) return { oldApp, show: false }
  const at = Number(dismissedAt)
  const snoozed = at > 0 && now - at >= 0 && now - at < snoozeMs
  return { oldApp, show: !snoozed }
}

/**
 * Whether this tab is the old app's out-of-scope view, from the live page. For
 * components/InstallPrompt.js: there the old-app card offers the install, so the generic
 * banner never shows beside it (even once the card is closed). Safe on the server (false).
 */
export function isOldAppView(canonical) {
  if (typeof window === 'undefined' || !canonical) return false
  const asApp = runsAsApp((m) => window.matchMedia(`(display-mode: ${m})`).matches, window.navigator.standalone)
  if (asApp) return false
  if (launchedFromApp(window.location.search, document.referrer)) return true
  try { return window.sessionStorage.getItem(OLD_APP_SESSION) === '1' } catch { return false }
}
