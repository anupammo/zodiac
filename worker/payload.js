// Reads a push message in either shape the server has sent:
//  - declarative Web Push: { web_push: 8030, notification: { title, body, navigate, tag, lang }, app_badge?, mutable? }
//    (plus the flat fields below, which the server still includes)
//  - the older flat shape: { kind, title, body, url, tag, lang }
// Returns one normalised object. Pure, so it is unit-tested in Node.

export const KINDS = ['morning', 'sky', 'week', 'recap', 'mantra', 'log', 'winback', 'test']
const BADGE_KINDS = ['morning', 'sky']

// Only same-site paths: a push message must never send someone to another site.
function pathOf(u, origin) {
  if (typeof u !== 'string' || !u) return null
  try {
    const url = new URL(u, origin)
    return `${url.pathname}${url.search}${url.hash}`
  } catch { return null }
}

function kindFrom(raw, url) {
  if (KINDS.includes(raw?.kind)) return raw.kind
  const m = /[?&]source=push-([a-z]+)/.exec(url || '')
  if (m && KINDS.includes(m[1])) return m[1]
  const t = /^zodiacsign-([a-z]+)$/.exec(raw?.notification?.tag || raw?.tag || '')
  return t && KINDS.includes(t[1]) ? t[1] : null
}

export function parsePush(raw, origin = 'https://zodiacsign.invalid') {
  const data = raw && typeof raw === 'object' ? raw : {}
  const n = data.web_push === 8030 && data.notification && typeof data.notification === 'object' ? data.notification : null
  const str = (v) => (typeof v === 'string' ? v : '')
  const url = pathOf(data.url, origin) || pathOf(n?.navigate, origin) || '/today'
  const kind = kindFrom(data, url)
  const badgeRaw = data.app_badge ?? n?.app_badge
  const badge = badgeRaw != null && Number.isFinite(Number(badgeRaw)) ? Number(badgeRaw) : (BADGE_KINDS.includes(kind) ? 1 : null)
  return {
    kind,
    title: str(n?.title) || str(data.title) || 'ZodiacSign',
    body: str(n?.body) || str(data.body),
    url,
    tag: str(n?.tag) || str(data.tag) || (kind ? `zodiacsign-${kind}` : 'zodiacsign'),
    lang: str(n?.lang) || str(data.lang) || undefined,
    merged: str(data.merged) || null,
    badge: BADGE_KINDS.includes(kind) ? badge : null,
  }
}

/** Text when the message was not JSON at all. */
export const parseText = (text) => ({ kind: null, title: 'ZodiacSign', body: String(text || ''), url: '/today', tag: 'zodiacsign', lang: undefined, merged: null, badge: null })

/** Body for /api/push/opened and /api/push/closed. */
export function pingBody(kind, { endpoint = null, lang } = {}) {
  const out = { kind }
  if (endpoint) out.endpoint = endpoint
  if (lang) out.locale = lang
  return JSON.stringify(out)
}
