'use client'
// Privacy-first usage counts. The server keeps only daily totals per event,
// language and a coarse bucket: no user ids, no cookies, no IP addresses.
// Respects Do Not Track, Global Privacy Control and the in-app switch.
const OPT_KEY = 'zs.analytics'
const FIRST_KEY = 'zs.a.first'
const DAY_KEY = 'zs.a.day'
const queue = []
let timer = null

export function analyticsAllowed() {
  if (typeof window === 'undefined') return false
  try { if (window.localStorage.getItem(OPT_KEY) === 'off') return false } catch { /* storage blocked */ }
  if (navigator.doNotTrack === '1' || window.doNotTrack === '1' || navigator.globalPrivacyControl) return false
  return true
}
export function setAnalytics(on) {
  try { on ? window.localStorage.removeItem(OPT_KEY) : window.localStorage.setItem(OPT_KEY, 'off') } catch { /* ignore */ }
}

function flush() {
  timer = null
  if (!queue.length) return
  const body = JSON.stringify({ l: document.documentElement.lang || 'en', e: queue.splice(0, 20) })
  try {
    if (navigator.sendBeacon?.('/api/e', new Blob([body], { type: 'application/json' }))) return
  } catch { /* fall through */ }
  fetch('/api/e', { method: 'POST', body, headers: { 'content-type': 'application/json' }, keepalive: true }).catch(() => {})
}

let hooked = false
export function track(event, bucket = '') {
  if (!analyticsAllowed()) return
  queue.push([event, String(bucket).toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 24)])
  if (!timer) timer = setTimeout(flush, 1500)
  if (!hooked) {
    // Don't lose queued counts when the page is left or the app goes to the background.
    hooked = true
    window.addEventListener('pagehide', () => { clearTimeout(timer); flush() })
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') { clearTimeout(timer); flush() } })
  }
}

const localDay = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

/** Once a day: an "active" count bucketed by days since first use (for retention), plus the visit source. */
export function trackVisit() {
  if (!analyticsAllowed()) return
  const today = localDay()
  let first = today, last = null
  try {
    first = window.localStorage.getItem(FIRST_KEY) || today
    last = window.localStorage.getItem(DAY_KEY)
    window.localStorage.setItem(FIRST_KEY, first)
    window.localStorage.setItem(DAY_KEY, today)
  } catch { return }
  const source = new URLSearchParams(window.location.search).get('source')
  if (source) track('source', source)
  if (last === today) return
  const age = Math.round((new Date(today) - new Date(first)) / 86400000)
  track('active', age <= 0 ? 'd0' : age === 1 ? 'd1' : age < 7 ? 'd2-6' : age < 30 ? 'd7-29' : 'd30')
  const standalone = window.matchMedia?.('(display-mode: standalone)').matches || navigator.standalone
  if (standalone) track('active_app')
}
