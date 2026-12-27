// Reads a push message in either shape the server has sent:
//  - declarative Web Push: { web_push: 8030, notification: { title, body, navigate, tag, lang }, app_badge?, mutable? }
//    (plus the flat fields below, which the server still includes)
//  - the older flat shape: { kind, title, body, url, tag, lang }
// Sign subscribers (docs/PUSH.md "Sign reminders") also get `sign` (a slug) and `profile_url`
// (where to go when this device shows its own profile line instead of the sign line).
// Returns one normalised object. Pure, so it is unit-tested in Node.

export const KINDS = ['morning', 'sky', 'week', 'recap', 'mantra', 'log', 'winback', 'test']
const BADGE_KINDS = ['morning', 'sky']
const SIGNS = ['aries', 'taurus', 'gemini', 'cancer', 'leo', 'virgo', 'libra', 'scorpio', 'sagittarius', 'capricorn', 'aquarius', 'pisces']

// Only same-site paths: a push message must never send someone to another site.
function pathOf(u, origin) {
  if (typeof u !== 'string' || !u) return null
  try {
    const url = new URL(u, origin)
    return `${url.pathname}${url.search}${url.hash}`
  } catch { return null }
}

// Stricter, for the new field: an absolute URL on another origin is dropped, not rewritten.
function ownPath(u, origin) {
  if (typeof u !== 'string' || !u) return null
  try {
    const url = new URL(u, origin)
    return url.origin === new URL(origin).origin ? `${url.pathname}${url.search}${url.hash}` : null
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
    sign: SIGNS.includes(data.sign) ? data.sign : null,
    profileUrl: ownPath(data.profile_url, origin),
  }
}

/**
 * The body to show: the on-device profile line when the snapshot (StatusSync) is from today,
 * or was prepared yesterday for today; otherwise the server's body (the generic text, or a
 * sign subscriber's sign line). `personal` is true when a snapshot line was used.
 * Actions (e.g. "Done ✓") only with a fresh snapshot. Pure: `today` is the device's YYYY-MM-DD.
 */
export function pickBody(data, st, today) {
  let body = data?.body || ''
  let personal = false
  const actions = []
  // A snapshot of any age means this device has a Today profile (StatusSync writes it only for one).
  const profile = Boolean(st && typeof st === 'object' && st.date)
  if (st && typeof st === 'object') {
    const fresh = st.date === today
    const fromYesterday = st.tomorrowDate === today
    if (fresh && st.lines?.[data.kind]) { body = st.lines[data.kind]; personal = true }
    else if (fromYesterday && st.tomorrow?.[data.kind]) { body = st.tomorrow[data.kind]; personal = true }
    const a = st.actions?.[data.kind]
    if (fresh && a?.task) actions.push({ action: `done:${a.task}`, title: a.title })
  }
  return { body, actions, personal, profile }
}

/**
 * Where a tap goes and how opens/dismissals are counted, for a payload that carried a sign
 * (`sign`, `profileUrl`). The morning: the profile line shown → the profile's page and v 'profile';
 * the sign line shown → the server's link and v 'sign'. The win-back has no profile line, so a
 * device with a Today profile goes to Today's guide (`profileUrl`); a sign-only device to the sign's month.
 * Without a sign: the server's link and no v (exactly as before).
 */
export function pickUrl(data, { personal = false, profile = false } = {}) {
  if (!data?.sign) return { url: data?.url, v: undefined }
  const toProfile = data.profileUrl && (personal || (data.kind === 'winback' && profile))
  return { url: toProfile ? data.profileUrl : data.url, v: data.kind === 'morning' ? (personal ? 'profile' : 'sign') : undefined }
}

/** Text when the message was not JSON at all. */
export const parseText = (text) => ({ kind: null, title: 'ZodiacSign', body: String(text || ''), url: '/today', tag: 'zodiacsign', lang: undefined, merged: null, badge: null, sign: null, profileUrl: null })

/** Body for /api/push/opened and /api/push/closed. */
export function pingBody(kind, { endpoint = null, lang, v } = {}) {
  const out = { kind }
  if (endpoint) out.endpoint = endpoint
  if (lang) out.locale = lang
  if (v === 'sign' || v === 'profile') out.v = v
  return JSON.stringify(out)
}
