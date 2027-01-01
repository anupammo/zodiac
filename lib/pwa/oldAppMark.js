// The old address's side of the old-app card (docs/MOVE.md "The old app on the canonical address"):
// middleware.js (the 308) and lib/move/client.js (the silent redirect) mark the app launches they
// send to the canonical address with ?via=old, which lib/pwa/oldApp.js reads there; and the card's
// choice of steps. Kept apart so that every page's bundle doesn't carry them.
// Self-contained (the same values as ./oldApp.js, which the unit tests compare), so the old
// address's lazy move code and every page's bundle don't share a chunk for it.
const APP_SOURCES = ['pwa', 'pwa-shortcut']
const VIA_PARAM = 'via'
const VIA_OLD = 'old'
const parseQuery = (search) => { try { return new URLSearchParams(search || '') } catch { return new URLSearchParams() } }
export const MARK = { APP_SOURCES, VIA_PARAM, VIA_OLD }

/** The old address's page runs as the installed old app (inside that app's scope). */
export function runningAsOldApp() {
  try {
    return window.navigator.standalone === true || ['standalone', 'minimal-ui', 'fullscreen', 'window-controls-overlay'].some((m) => window.matchMedia(`(display-mode: ${m})`).matches)
  } catch { return false }
}

/**
 * The old address, sending a page request here: the query to send, with `via=old` added when
 * this is an app launch (`source=pwa` / `pwa-shortcut`, or `standalone`: the page runs as the old
 * app, which the old address can tell because it is inside that app's scope). Otherwise `search`
 * unchanged. `search` as in location.search ('' or '?…').
 */
export function markOldApp(search, standalone = false) {
  const q = parseQuery(search)
  if (q.get(VIA_PARAM) === VIA_OLD) return search || ''
  if (!standalone && !APP_SOURCES.includes(q.get('source'))) return search || ''
  q.set(VIA_PARAM, VIA_OLD)
  return `?${q}`
}

/** Which steps to give: 'ios', 'android' or 'desktop' (a desktop app window redirects too). */
export function platformOf(ua, iOS = false) {
  if (iOS) return 'ios'
  return /android/i.test(String(ua || '')) ? 'android' : 'desktop'
}

