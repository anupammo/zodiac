// Family sync: end-to-end encryption and conflict-free merging.
// The key lives only in the invite link's #fragment and on family devices;
// the server stores ciphertext it cannot read.

const enc = new TextEncoder()
const dec = new TextDecoder()
const b64u = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
const unb64u = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4)), (c) => c.charCodeAt(0))
const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('')

export function newFamilyCredentials() {
  const id = b64u(crypto.getRandomValues(new Uint8Array(16)))
  const key = b64u(crypto.getRandomValues(new Uint8Array(32)))
  return { id, key }
}

export function inviteFragment({ id, key }) { return `${id}.${key}` }
export function parseFragment(fragment) {
  const m = /^#?([A-Za-z0-9_-]{22})\.([A-Za-z0-9_-]{43})$/.exec(fragment || '')
  return m ? { id: m[1], key: m[2] } : null
}

/** What the server sees: a hash of the id, and a hash-able write token derived from the key. */
export async function serverIds({ id, key }) {
  const idHash = hex(await crypto.subtle.digest('SHA-256', enc.encode(`zodiacsign-family:${id}`)))
  const hmacKey = await crypto.subtle.importKey('raw', unb64u(key), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  const writeToken = b64u(await crypto.subtle.sign('HMAC', hmacKey, enc.encode(`write:${id}`)))
  return { idHash, writeToken }
}

async function aesKey(key) {
  return crypto.subtle.importKey('raw', unb64u(key), 'AES-GCM', false, ['encrypt', 'decrypt'])
}
export async function encryptData(key, data) {
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await aesKey(key), enc.encode(JSON.stringify(data)))
  return { iv: b64u(iv), ct: b64u(ct) }
}
export async function decryptData(key, { iv, ct }) {
  const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64u(iv) }, await aesKey(key), unb64u(ct))
  return JSON.parse(dec.decode(pt))
}

// ── Merge ───────────────────────────────────────────────────────────────────
// Shared part of the state. Device-only fields (activeId, reminders,
// seenBadges, family credentials) are never synced.
export function sharedPart(state) {
  return { members: state.members || [], logs: state.logs || {}, plans: state.plans || {}, pastPlans: state.pastPlans || {}, deleted: state.deleted || {} }
}

const newer = (a, b) => ((a?.updatedAt || 0) >= (b?.updatedAt || 0) ? a : b)

function mergeDay(a = {}, b = {}) {
  const out = { ...a, ...b }
  const ta = a._ts || {}, tb = b._ts || {}
  const keys = new Set([...Object.keys(a), ...Object.keys(b)].filter((k) => !k.startsWith('_')))
  for (const k of keys) {
    if (!(k in a)) out[k] = b[k]
    else if (!(k in b)) out[k] = a[k]
    else out[k] = (ta[k] || 0) >= (tb[k] || 0) ? a[k] : b[k]
  }
  out._ts = { ...ta }
  for (const [k, v] of Object.entries(tb)) out._ts[k] = Math.max(out._ts[k] || 0, v)
  if (a._t || b._t) out._t = a._t || b._t
  if (a._first || b._first) out._first = [a._first, b._first].filter(Boolean).sort()[0]
  return out
}

/** Deterministic, order-independent merge of two shared states. */
export function mergeShared(x, y) {
  const deleted = { ...x.deleted }
  for (const [id, t] of Object.entries(y.deleted || {})) deleted[id] = Math.max(deleted[id] || 0, t)
  const byId = {}
  for (const m of [...(x.members || []), ...(y.members || [])]) byId[m.id] = byId[m.id] ? newer(byId[m.id], m) : m
  const members = Object.values(byId)
    .filter((m) => !(deleted[m.id] && deleted[m.id] >= (m.updatedAt || 0)))
    .sort((a, b) => (a.createdAt || '').localeCompare(b.createdAt || '') || a.id.localeCompare(b.id))
  const live = new Set(members.map((m) => m.id))
  const logs = {}
  for (const id of live) {
    const la = x.logs?.[id] || {}, lb = y.logs?.[id] || {}
    const days = {}
    for (const k of new Set([...Object.keys(la), ...Object.keys(lb)])) days[k] = mergeDay(la[k], lb[k])
    if (Object.keys(days).length) logs[id] = days
  }
  const plans = {}
  for (const id of live) {
    const pa = x.plans?.[id], pb = y.plans?.[id]
    const p = pa && pb ? newer(pa, pb) : pa || pb
    if (p && !p.removed) plans[id] = p
    else if (p?.removed) plans[id] = p // keep tombstone so the stop propagates
  }
  const pastPlans = {}
  for (const id of live) {
    const seen = new Map()
    for (const pp of [...(x.pastPlans?.[id] || []), ...(y.pastPlans?.[id] || [])]) seen.set(`${pp.id}|${pp.firstStage}`, pp)
    if (seen.size) pastPlans[id] = [...seen.values()]
  }
  return { members, logs, plans, pastPlans, deleted }
}
