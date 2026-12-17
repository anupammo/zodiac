'use client'
// Client side of family sharing: create / join / leave, and two-way sync with
// the encrypted vault. Plain data never leaves the device unencrypted.
import { actions, getState } from './store'
import { track } from '@/lib/analytics'
import { newFamilyCredentials, inviteFragment, parseFragment, serverIds, encryptData, decryptData, sharedPart, syncError } from './sync'

// ── Tiny status store for the UI ────────────────────────────────────────────
// `retrying`: the server asked us to slow down (429); not shown as a failure. `error` holds a code,
// e.g. 'too-large' when the shared copy has outgrown the server's size cap.
let status = { state: 'idle', at: null, error: null } // idle | syncing | ok | retrying | error | gone
const listeners = new Set()
const setStatus = (patch) => { status = { ...status, ...patch }; listeners.forEach((l) => l()) }
export const syncStatus = {
  get: () => status,
  subscribe: (l) => { listeners.add(l); return () => listeners.delete(l) },
}

const canon = (v) => JSON.stringify(v, (k, x) => (x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => a.localeCompare(b))) : x))
let lastSynced = null // canonical shared state at the last successful sync
let idsCache = null
async function ids(family) {
  if (!idsCache || idsCache.id !== family.id) idsCache = { id: family.id, ...(await serverIds(family)) }
  return idsCache
}

export function inviteUrl(family, locale) {
  const prefix = locale === 'en' ? '' : `/${locale}`
  return `${window.location.origin}${prefix}/family/join#${inviteFragment(family)}`
}

export function hasLocalChanges() {
  const s = getState()
  return Boolean(s?.family) && canon(sharedPart(s)) !== lastSynced
}

async function push() {
  for (let attempt = 0; attempt < 4; attempt++) {
    const s = getState()
    const fam = s.family
    if (!fam) return
    const { idHash, writeToken } = await ids(fam)
    const box = await encryptData(fam.key, sharedPart(s))
    const res = await fetch(`/api/family/${idHash}`, {
      method: 'PUT', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ writeToken, baseVersion: fam.version || 0, ...box }),
    })
    if (res.ok) {
      const { version } = await res.json()
      actions.setFamilyVersion(version)
      lastSynced = canon(sharedPart(getState()))
      setStatus({ state: 'ok', at: Date.now(), error: null })
      return
    }
    if (res.status === 409) {
      const { current } = await res.json()
      if (current) actions.applyRemote(await decryptData(fam.key, current), current.version)
      else actions.setFamilyVersion(0)
      continue
    }
    if (res.status === 403) throw Object.assign(new Error('forbidden'), { code: 'forbidden' })
    throw await syncError(res, 'push')
  }
  throw new Error('conflict')
}

async function pull() {
  const fam = getState()?.family
  if (!fam) return
  const { idHash } = await ids(fam)
  const res = await fetch(`/api/family/${idHash}?v=${fam.version || 0}`, { cache: 'no-store' })
  if (res.status === 204) {
    if (lastSynced === null) lastSynced = canon(sharedPart(getState()))
    return
  }
  if (res.status === 404) {
    // Never uploaded yet (first push failed), or deleted by a family member.
    if (!fam.version) return push()
    setStatus({ state: 'gone', error: 'gone' })
    return 'gone'
  }
  if (!res.ok) throw await syncError(res, 'pull')
  const current = await res.json()
  const remote = await decryptData(fam.key, current)
  const merged = actions.applyRemote(remote, current.version)
  if (canon(merged) !== canon(sharedPart(remote))) await push() // we had changes they don't
  else lastSynced = canon(sharedPart(getState()))
}

// Background syncs back off after a failure: 3 min, 6, 12 … up to 30 min, or longer if the server's
// Retry-After says so. A sync someone asks for ({ force: true }) always runs.
const BASE_MS = 180_000
const MAX_MS = 30 * 60_000
let failures = 0
let notBefore = 0
/** Milliseconds until the next background sync should run. */
export function nextSyncDelay() {
  return Math.max(BASE_MS, notBefore - Date.now())
}

let running = null
/** Pull, merge, and push if needed. Safe to call often; calls are serialised. Resolves to the status state. */
export function syncNow({ force = false } = {}) {
  if (running) return running
  if (!getState()?.family) return Promise.resolve('idle')
  if (!force && Date.now() < notBefore) return Promise.resolve(status.state)
  setStatus({ state: 'syncing' })
  running = (async () => {
    try {
      // A brand-new family has nothing on the server yet: upload first.
      const r = getState().family?.version ? await pull() : await push()
      if (r !== 'gone') {
        if (hasLocalChanges()) await push()
        setStatus({ state: 'ok', at: Date.now(), error: null })
      }
      failures = 0
      notBefore = 0
    } catch (e) {
      failures += 1
      const backoff = Math.min(MAX_MS, BASE_MS * 2 ** (failures - 1))
      notBefore = Date.now() + Math.max(backoff, (e.retryAfter || 0) * 1000)
      if (e.code === 'rate-limited') setStatus({ state: 'retrying', error: null })
      else setStatus({ state: 'error', error: e.code || e.message })
      track('sync_error', `family-${e.code || (e instanceof TypeError ? 'network' : 'other')}`)
    } finally {
      running = null
    }
    return status.state
  })()
  return running
}

export async function createFamily() {
  const cred = newFamilyCredentials()
  resetBackoff()
  actions.setFamily({ ...cred, version: 0, createdAt: Date.now() })
  track('family_create')
  lastSynced = null
  await syncNow({ force: true })
  return getState().family
}

/** Fetch and decrypt a family from an invite fragment without joining yet (for the preview). */
export async function previewFamily(fragment) {
  const cred = parseFragment(fragment)
  if (!cred) return { error: 'invalid' }
  const { idHash } = await serverIds(cred)
  const res = await fetch(`/api/family/${idHash}`, { cache: 'no-store' })
  if (res.status === 404) return { error: 'gone' }
  if (!res.ok) return { error: 'network' }
  const current = await res.json()
  try {
    const data = await decryptData(cred.key, current)
    return { cred, current, data }
  } catch {
    return { error: 'invalid' }
  }
}

// A new family (or none) starts with a clean slate: no waiting out the last one's backoff.
function resetBackoff() {
  failures = 0
  notBefore = 0
}

export async function joinFamily({ cred, current, data }) {
  resetBackoff()
  actions.setFamily({ ...cred, version: current.version, joinedAt: Date.now() })
  track('family_join')
  idsCache = null
  lastSynced = null
  const merged = actions.applyRemote(data, current.version)
  if (canon(merged) !== canon(sharedPart(data))) await push() // bring this phone's profiles into the family
  else lastSynced = canon(sharedPart(getState()))
  setStatus({ state: 'ok', at: Date.now(), error: null })
}

/** Stop syncing on this phone; the family's shared copy and this phone's data both stay. */
export function leaveFamily() {
  resetBackoff()
  actions.setFamily(null)
  idsCache = null
  lastSynced = null
  setStatus({ state: 'idle', at: null, error: null })
}

/** Delete the shared copy for everyone, then leave. Each phone keeps its own data. */
export async function deleteSharedCopy() {
  const fam = getState()?.family
  if (!fam) return
  const { idHash, writeToken } = await ids(fam)
  await fetch(`/api/family/${idHash}`, { method: 'DELETE', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ writeToken }) })
  leaveFamily()
}
