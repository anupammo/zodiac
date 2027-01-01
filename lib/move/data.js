// Moving this phone's data from an old address to the canonical one (docs/MOVE.md).
// Pure functions, unit-tested in Node (tests/unit/move.test.mjs): read the device's stores,
// pack them into a versioned, compact string for a URL #fragment, unpack and validate that
// string strictly, and merge it into what the new address already holds.
// The packed data only ever travels in the #fragment, which browsers never send to a server.
import { cleanMembers, mergeShared, sharedPart } from '@/lib/wellness/sync'
import { SIGN_SLUGS } from '@/lib/signSlugs'

export const MOVE_VERSION = 1
/** Longest #d= value accepted (characters). Browsers allow ~2 MB URLs; real data is a few kB. */
export const MAX_ENCODED = 1_000_000
/** Most bytes the JSON may have once decompressed (stops a tiny "zip bomb" fragment). */
export const MAX_JSON = 4_000_000
const MAX_MEMBERS = 8 // lib/wellness/store.js MAX_MEMBERS

/** Every localStorage key that moves (docs/MOVE.md lists the ones that don't, and why). */
export const KEYS = {
  wellness: 'zodiacsign.wellness',
  mySign: 'zs.mySign',
  signPush: 'zs.push.sign',
  kundli: 'zs.kundli',
  place: 'zs.place',
  ask: 'zs.push.ask',
  opens: 'zs.push.opens',
  hint: 'zs.push.hint',
  analytics: 'zs.analytics',
  first: 'zs.a.first',
}

// ── Small validators ────────────────────────────────────────────────────────
const isObj = (v) => Boolean(v) && typeof v === 'object' && !Array.isArray(v)
const isNum = (v) => typeof v === 'number' && Number.isFinite(v)
const str = (v, max) => typeof v === 'string' && v.length <= max
const DAY_RE = /^\d{4}-\d{2}-\d{2}$/
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/
const ID_RE = /^[A-Za-z0-9_-]{1,16}$/
const FIELD_RE = /^[_A-Za-z0-9]{1,24}$/
const isDay = (v) => typeof v === 'string' && DAY_RE.test(v)
const isTime = (v) => typeof v === 'string' && TIME_RE.test(v)
const pick = (o, keys) => { const out = {}; for (const k of keys) if (o[k] !== undefined) out[k] = o[k]; return out }
/** Keys of an object that pass `keyOk`, with values mapped by `fn` (undefined drops the entry). */
function mapObj(o, keyOk, fn, max = 5000) {
  if (!isObj(o)) return {}
  const out = {}
  let n = 0
  for (const [k, v] of Object.entries(o)) {
    if (n >= max || !keyOk(k)) continue
    const x = fn(v, k)
    if (x !== undefined) { out[k] = x; n++ }
  }
  return out
}
const scalar = (v) => (v === null || typeof v === 'boolean' || isNum(v) || str(v, 500) ? v : undefined)
const flat = (o) => (isObj(o) ? mapObj(o, (k) => FIELD_RE.test(k), scalar, 64) : undefined)

function cleanDay(day) {
  if (!isObj(day)) return undefined
  const out = {}
  for (const [k, v] of Object.entries(day)) {
    if (!FIELD_RE.test(k)) continue
    if (k === '_t') { const t = flat(v); if (t) out._t = t; continue }
    if (k === '_ts') { out._ts = mapObj(v, (f) => FIELD_RE.test(f), (n) => (isNum(n) ? n : undefined), 64); continue }
    if (k === '_first') { if (str(v, 40)) out._first = v; continue }
    const x = scalar(v)
    if (x !== undefined) out[k] = x
  }
  return out
}

// ── Each store ──────────────────────────────────────────────────────────────
/** The on-device app state (lib/wellness/store.js, version 2), with only the known fields. */
export function cleanWellness(w) {
  if (!isObj(w) || w.version !== 2) return null
  const members = cleanMembers(w.members).slice(0, MAX_MEMBERS)
  const ids = new Set(members.map((m) => m.id))
  const out = {
    version: 2,
    activeId: typeof w.activeId === 'string' && ids.has(w.activeId) ? w.activeId : members[0]?.id || null,
    members,
    logs: mapObj(w.logs, (k) => ID_RE.test(k), (days) => mapObj(days, isDay, cleanDay, 3700)),
    plans: mapObj(w.plans, (k) => ID_RE.test(k), (p) => (isObj(p) ? pick(Object.fromEntries(Object.entries(p).filter(([, v]) => scalar(v) !== undefined)), ['id', 'start', 'updatedAt', 'removed']) : undefined)),
    pastPlans: mapObj(w.pastPlans, (k) => ID_RE.test(k), (list) => (Array.isArray(list) ? list.filter((pp) => isObj(pp) && str(pp.id, 40)).slice(0, 100).map((pp) => pick(pp, ['id', 'firstStage', 'completedOn'])) : undefined)),
    deleted: mapObj(w.deleted, (k) => ID_RE.test(k), (t) => (isNum(t) ? t : undefined)),
    seenBadges: mapObj(w.seenBadges, (k) => ID_RE.test(k), (list) => (Array.isArray(list) ? list.filter((b) => str(b, 40)).slice(0, 300) : undefined)),
    reminders: Array.isArray(w.reminders)
      ? w.reminders.filter((r) => isObj(r) && str(r.id, 24) && isTime(r.time)).slice(0, 12).map((r) => ({ id: r.id, time: r.time, on: Boolean(r.on) }))
      : null,
    notify: cleanNotify(w.notify),
    family: cleanFamily(w.family),
    referral: cleanReferral(w.referral),
  }
  return out
}
function cleanNotify(n) {
  if (!isObj(n)) return null
  const out = {}
  if (isObj(n.quiet) && isTime(n.quiet.start) && isTime(n.quiet.end)) out.quiet = { on: Boolean(n.quiet.on), start: n.quiet.start, end: n.quiet.end }
  if (n.pausedUntil === null || (str(n.pausedUntil, 40) && !Number.isNaN(Date.parse(n.pausedUntil)))) out.pausedUntil = n.pausedUntil
  return Object.keys(out).length ? out : null
}
function cleanFamily(f) {
  if (!isObj(f) || !/^[A-Za-z0-9_-]{22}$/.test(f.id || '') || !/^[A-Za-z0-9_-]{43}$/.test(f.key || '')) return null
  return { id: f.id, key: f.key, version: isNum(f.version) ? f.version : 0, ...pick(Object.fromEntries(Object.entries(f).filter(([, v]) => isNum(v))), ['createdAt', 'joinedAt']) }
}
function cleanReferral(r) {
  if (!isObj(r) || !/^[A-Za-z0-9]{4,16}$/.test(r.code || '') || !/^[A-Za-z0-9_-]{8,40}$/.test(r.device || '')) return null
  return {
    code: r.code, device: r.device,
    via: str(r.via, 16) ? r.via : null,
    sent: Boolean(r.sent),
    dates: Array.isArray(r.dates) ? r.dates.filter((d) => str(d, 40)).slice(0, 200) : [],
    checkedAt: isNum(r.checkedAt) ? r.checkedAt : 0,
  }
}
const cleanSign = (v) => (typeof v === 'string' && SIGN_SLUGS.includes(v) ? v : null)
function cleanSignPush(v) {
  if (!isObj(v) || !SIGN_SLUGS.includes(v.slug)) return null
  return { slug: v.slug, time: isTime(v.time) ? v.time : null, by: v.by === 'today' ? 'today' : 'sign' }
}
function cleanKundli(v) {
  if (!isObj(v) || !isDay(v.date)) return null
  return {
    name: str(v.name, 60) ? v.name : '', date: v.date,
    time: isTime(v.time) ? v.time : '', unknown: Boolean(v.unknown),
    city: str(v.city, 40) ? v.city : '', memberId: str(v.memberId, 16) ? v.memberId : '',
  }
}
function cleanPlace(v) {
  if (!isObj(v)) return null
  if (v.id === 'here') return isNum(v.lat) && isNum(v.lon) && Math.abs(v.lat) <= 90 && Math.abs(v.lon) <= 180 && str(v.tz, 64) && v.tz ? { id: 'here', lat: v.lat, lon: v.lon, tz: v.tz } : null
  return /^[a-z0-9-]{1,40}$/.test(v.id || '') ? { id: v.id } : null
}
function cleanAsk(v) {
  if (!isObj(v)) return null
  return {
    earned: Boolean(v.earned), days: Array.isArray(v.days) ? v.days.filter(isDay).slice(-3) : [],
    later: Number.isInteger(v.later) && v.later >= 0 && v.later < 10 ? v.later : 0,
    until: isNum(v.until) ? v.until : 0, done: Boolean(v.done),
  }
}
const cleanOpens = (v) => (Array.isArray(v) ? v.filter((o) => isObj(o) && isDay(o.d) && Number.isInteger(o.m) && o.m >= 0 && o.m < 1440).slice(-14).map((o) => ({ d: o.d, m: o.m })) : null)

const CLEAN = {
  w: cleanWellness, mySign: cleanSign, signPush: cleanSignPush, kundli: cleanKundli, place: cleanPlace,
  ask: cleanAsk, opens: (v) => { const o = cleanOpens(v); return o?.length ? o : null },
  hint: (v) => (isTime(v) ? v : null), analyticsOff: (v) => (v === true ? true : null), first: (v) => (isDay(v) ? v : null),
}
/** The packed field names, in the order they are packed. */
export const FIELDS = Object.keys(CLEAN)

/** Drops empty and invalid stores; returns only fields that hold something. */
export function cleanDevice(d) {
  const out = {}
  if (!isObj(d)) return out
  for (const f of FIELDS) {
    const v = d[f] == null ? null : CLEAN[f](d[f])
    if (v != null) out[f] = v
  }
  return out
}

/**
 * Reads this origin's stores through `getItem` (localStorage.getItem, or a Map's get in tests).
 * `wellness` replaces the raw app state (the live store, already migrated to version 2).
 */
export function readDevice(getItem, { wellness } = {}) {
  const json = (key) => { try { return JSON.parse(getItem(key) ?? 'null') } catch { return null } }
  const raw = (key) => { try { return getItem(key) ?? null } catch { return null } }
  const mySign = json(KEYS.mySign)
  return cleanDevice({
    w: wellness !== undefined ? wellness : json(KEYS.wellness),
    // A Western slug (lib/mySign.js); moved without its `from` mark, which nothing reads back.
    mySign: mySign && (mySign.sys == null || mySign.sys === 'tropical') ? mySign.slug : null,
    signPush: json(KEYS.signPush),
    kundli: json(KEYS.kundli),
    place: json(KEYS.place),
    ask: json(KEYS.ask),
    opens: json(KEYS.opens),
    hint: json(KEYS.hint),
    analyticsOff: raw(KEYS.analytics) === 'off' ? true : null,
    first: raw(KEYS.first),
  })
}

const someLog = (w) => Object.values(w?.logs || {}).some((days) => Object.values(days || {}).some((day) => Object.entries(day || {}).some(([k, v]) => !k.startsWith('_') && v != null && v !== false)))
/**
 * Whether there is anything personal worth moving. Analytics dates, open times and the
 * reminder soft-ask move along when there is, but alone they don't make the card show.
 */
export function hasData(d) {
  const w = d?.w
  return Boolean(
    w?.members?.length || someLog(w) || w?.family || (w?.referral && (w.referral.sent || w.referral.dates?.length)) ||
    w?.reminders?.some((r) => r.on) || d?.mySign || d?.signPush || d?.kundli || d?.place,
  )
}

// ── Packing ─────────────────────────────────────────────────────────────────
/** The versioned object that travels: { v, at, from, s: stores, push?: { on, endpoint? } }. */
export function buildPayload(device, { at = Date.now(), from = '', push = null } = {}) {
  const p = { v: MOVE_VERSION, at, from: String(from).slice(0, 255), s: cleanDevice(device) }
  const pp = cleanPush(push)
  if (pp) p.push = pp
  return p
}
function cleanPush(p) {
  if (!isObj(p)) return null
  const out = { on: Boolean(p.on) }
  if (str(p.endpoint, 1000) && /^https:\/\//.test(p.endpoint)) out.endpoint = p.endpoint
  return out
}

const PAYLOAD_KEYS = new Set(['v', 'at', 'from', 's', 'push'])
const STORE_KEYS = new Set(FIELDS)
/**
 * Strict check of an unpacked object: the right version, only known keys at the top and in
 * `s` (anything else rejects the whole thing), then each store cleaned field by field.
 * Returns { ok: true, data } or { ok: false, error }.
 */
export function validatePayload(p) {
  if (!isObj(p)) return { ok: false, error: 'shape' }
  if (p.v !== MOVE_VERSION) return { ok: false, error: 'version' }
  for (const k of Object.keys(p)) if (!PAYLOAD_KEYS.has(k)) return { ok: false, error: `key:${k}` }
  if (!isNum(p.at) || !str(p.from || '', 255) || !isObj(p.s)) return { ok: false, error: 'shape' }
  for (const k of Object.keys(p.s)) if (!STORE_KEYS.has(k)) return { ok: false, error: `key:s.${k}` }
  if (p.s.w != null && !cleanWellness(p.s.w)) return { ok: false, error: 'wellness' }
  const data = { v: MOVE_VERSION, at: p.at, from: p.from || '', s: cleanDevice(p.s) }
  const push = cleanPush(p.push)
  if (push) data.push = push
  return { ok: true, data }
}

// base64url without padding. Built in chunks: spreading a big array into fromCharCode overflows the stack.
export function toB64u(bytes) {
  let bin = ''
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000))
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}
export function fromB64u(s) {
  if (!/^[A-Za-z0-9_-]*$/.test(s)) throw new Error('b64')
  const bin = atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4))
  const out = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i)
  return out
}

async function pipe(bytes, stream, max = Infinity) {
  const reader = new Blob([bytes]).stream().pipeThrough(stream).getReader()
  const parts = []
  let size = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    size += value.length
    if (size > max) { reader.cancel().catch(() => {}); throw new Error('too-large') }
    parts.push(value)
  }
  const out = new Uint8Array(size)
  let at = 0
  for (const p of parts) { out.set(p, at); at += p.length }
  return out
}
const canGzip = () => typeof CompressionStream === 'function' && typeof DecompressionStream === 'function'

/**
 * The #d= value: "g" + base64url(gzip(JSON)) where CompressionStream exists, else
 * "j" + base64url(JSON). Throws 'too-large' past MAX_ENCODED.
 */
export async function encodePayload(payload, { gzip = canGzip() } = {}) {
  const json = new TextEncoder().encode(JSON.stringify(payload))
  const out = gzip ? `g${toB64u(await pipe(json, new CompressionStream('gzip')))}` : `j${toB64u(json)}`
  if (out.length > MAX_ENCODED) throw new Error('too-large')
  return out
}

/** Reverses encodePayload and validates. Never throws: { ok, data } or { ok: false, error }. */
export async function decodePayload(value) {
  try {
    if (typeof value !== 'string' || value.length < 2) return { ok: false, error: 'empty' }
    if (value.length > MAX_ENCODED) return { ok: false, error: 'too-large' }
    const kind = value[0]
    const bytes = fromB64u(value.slice(1))
    let json
    if (kind === 'g') {
      if (!canGzip()) return { ok: false, error: 'no-gzip' }
      json = await pipe(bytes, new DecompressionStream('gzip'), MAX_JSON)
    } else if (kind === 'j') {
      if (bytes.length > MAX_JSON) return { ok: false, error: 'too-large' }
      json = bytes
    } else return { ok: false, error: 'kind' }
    return validatePayload(JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(json)))
  } catch (e) {
    return { ok: false, error: e?.message === 'too-large' ? 'too-large' : 'corrupt' }
  }
}

/** Reads "#d=…&s=1" (s=1: the visitor tapped Sign in on the old address). */
export function parseMoveHash(hash) {
  const q = new URLSearchParams(String(hash || '').replace(/^#/, ''))
  return { d: q.get('d') || '', signIn: q.get('s') === '1' }
}
export const moveHash = (encoded, { signIn = false } = {}) => `#d=${encoded}${signIn ? '&s=1' : ''}`

// ── Merging ─────────────────────────────────────────────────────────────────
/** Latest change recorded anywhere in an app state (profiles, ticks, plans, removals). */
export function lastActivity(w) {
  if (!w) return 0
  let t = 0
  const see = (v) => { if (isNum(v) && v > t) t = v }
  for (const m of w.members || []) see(m.updatedAt)
  for (const days of Object.values(w.logs || {})) for (const day of Object.values(days || {})) for (const v of Object.values(day?._ts || {})) see(v)
  for (const p of Object.values(w.plans || {})) see(p?.updatedAt)
  for (const v of Object.values(w.deleted || {})) see(v)
  return t
}

const either = (a, b, preferB) => (a == null ? b : b == null ? a : preferB ? b : a)

function mergeWellness(a, b, incomingNewer, notes) {
  if (!b) return a || null
  if (!a) return { ...b, family: null, referral: null } // credentials never come in (below)
  const shared = mergeShared(sharedPart(a), sharedPart(b))
  const live = new Set(shared.members.map((m) => m.id))
  const seenBadges = {}
  for (const id of live) {
    const list = [...new Set([...(a.seenBadges?.[id] || []), ...(b.seenBadges?.[id] || [])])]
    if (list.length) seenBadges[id] = list
  }
  if (a.family && b.family && a.family.id !== b.family.id) notes.push('family-kept')
  const activeId = [a.activeId, b.activeId].find((id) => id && live.has(id)) || shared.members[0]?.id || null
  return {
    version: 2, activeId, ...shared, seenBadges,
    reminders: either(a.reminders, b.reminders, incomingNewer),
    notify: either(a.notify, b.notify, incomingNewer),
    // Credentials never come in through the link (anyone can craft one): a family link is only
    // joined through the family's own invite page (MoveView offers it, see pendingFamily), and the
    // invite code stays this phone's own.
    family: a.family || null,
    referral: a.referral || null,
  }
}

function mergeAsk(a, b) {
  if (!a || !b) return a || b || null
  return {
    earned: a.earned || b.earned, done: a.done || b.done,
    days: [...new Set([...a.days, ...b.days])].sort().slice(-3),
    later: Math.max(a.later, b.later), until: Math.max(a.until, b.until),
  }
}
function mergeOpens(a, b) {
  if (!a || !b) return a || b || null
  const byDay = new Map()
  for (const o of [...b, ...a]) byDay.set(o.d, o) // the same day: this address's own time wins
  return [...byDay.values()].sort((x, y) => x.d.localeCompare(y.d)).slice(-14)
}

/**
 * Merges moved stores (`incoming`, cleaned) into this address's (`local`, cleaned).
 * Nothing is silently overwritten: profiles and family members are kept from both sides
 * (one per id, the most recently edited copy), ritual ticks merge per task by time, badges
 * are unioned. A setting held on both sides takes the incoming side only when its latest dated
 * activity is newer than this phone's; otherwise (also when neither side has any) this phone's
 * own choice stays. The family link and the invite code are never taken (see mergeWellness);
 * a moved family link is returned as `pendingFamily` for the person to join on purpose.
 * Returns { next, summary, pendingFamily }.
 */
export function mergeDevice(local, incoming) {
  const a = cleanDevice(local)
  const b = cleanDevice(incoming)
  const incomingNewer = lastActivity(b.w) > lastActivity(a.w)
  const notes = []
  const next = {
    w: mergeWellness(a.w, b.w, incomingNewer, notes),
    mySign: either(a.mySign, b.mySign, incomingNewer),
    signPush: b.signPush || null, // pending: the subscription itself must be made again here
    kundli: either(a.kundli, b.kundli, incomingNewer),
    place: either(a.place, b.place, incomingNewer),
    ask: mergeAsk(a.ask, b.ask),
    opens: mergeOpens(a.opens, b.opens),
    hint: either(a.hint, b.hint, incomingNewer),
    analyticsOff: a.analyticsOff || b.analyticsOff || null, // "off" anywhere stays off
    first: [a.first, b.first].filter(Boolean).sort()[0] || null,
  }
  for (const k of Object.keys(next)) if (next[k] == null) delete next[k]
  const fam = b.w?.family
  const pendingFamily = fam && !a.w?.family ? { id: fam.id, key: fam.key } : null
  return { next, summary: summarize(a, b, next, notes), pendingFamily }
}

function ritualDays(w) {
  let n = 0
  for (const days of Object.values(w?.logs || {})) for (const day of Object.values(days || {})) if (Object.entries(day || {}).some(([k, v]) => !k.startsWith('_') && v != null && v !== false)) n++
  return n
}
const same = (x, y) => JSON.stringify(x ?? null) === JSON.stringify(y ?? null)
/** Settings compared for "kept on this phone": [name, read from a cleaned device]. */
const SETTINGS = [
  ['mySign', (d) => d.mySign], ['kundli', (d) => d.kundli], ['place', (d) => d.place], ['hint', (d) => d.hint],
  ['reminders', (d) => d.w?.reminders], ['notify', (d) => d.w?.notify],
]
/**
 * What the move page lists, from what actually changed (`next` against this phone's `a`):
 * counts of the moved profiles and days, and a setting only when the moved value was taken.
 * The old address's card calls it with a = {} and next = the device (everything would move).
 */
export function summarize(a, b, next, notes = []) {
  const localIds = new Set((a.w?.members || []).map((m) => m.id))
  const moved = b.w?.members || []
  const taken = (read) => read(b) != null && same(read(next), read(b)) && !same(read(a), read(b))
  const kept = SETTINGS.some(([, read]) => read(a) != null && read(b) != null && !same(read(a), read(b)) && same(read(next), read(a)))
  if (kept && !notes.includes('settings-kept')) notes = [...notes, 'settings-kept']
  const fam = b.w?.family
  return {
    profiles: moved.length,
    newProfiles: moved.filter((m) => !localIds.has(m.id)).length,
    names: moved.map((m) => m.name).filter(Boolean).slice(0, MAX_MEMBERS),
    total: next.w?.members?.length || 0,
    ritualDays: ritualDays(b.w),
    badges: Object.values(b.w?.seenBadges || {}).reduce((n, l) => n + l.length, 0),
    sign: taken((d) => d.mySign) ? b.mySign : null,
    kundli: taken((d) => d.kundli),
    family: Boolean(fam) && next.w?.family?.id === fam.id && a.w?.family?.id !== fam.id,
    familyPending: Boolean(fam) && !a.w?.family && next.w?.family?.id !== fam.id,
    reminders: Boolean(b.signPush || (b.w?.reminders?.some((r) => r.on) && taken((d) => d.w?.reminders))),
    notes,
  }
}
