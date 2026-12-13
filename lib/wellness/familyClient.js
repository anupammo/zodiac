'use client'
// Client side of family sharing: create / join / leave, and two-way sync with
// the encrypted vault. Plain data never leaves the device unencrypted.
import { actions, getState } from './store'
import { track } from '@/lib/analytics'
import { newFamilyCredentials, inviteFragment, parseFragment, serverIds, encryptData, decryptData, sharedPart } from './sync'

// ── Tiny status store for the UI ────────────────────────────────────────────
let status = { state: 'idle', at: null, error: null } // idle | syncing | ok | error | gone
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
    throw new Error(res.status === 403 ? 'forbidden' : `push ${res.status}`)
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
  if (!res.ok) throw new Error(`pull ${res.status}`)
  const current = await res.json()
  const remote = await decryptData(fam.key, current)
  const merged = actions.applyRemote(remote, current.version)
  if (canon(merged) !== canon(sharedPart(remote))) await push() // we had changes they don't
  else lastSynced = canon(sharedPart(getState()))
}

let running = null
/** Pull, merge, and push if needed. Safe to call often; calls are serialised. */
export function syncNow() {
  if (running) return running
  if (!getState()?.family) return Promise.resolve()
  setStatus({ state: 'syncing' })
  running = (async () => {
    try {
      // A brand-new family has nothing on the server yet: upload first.
      const r = getState().family?.version ? await pull() : await push()
      if (r !== 'gone') {
        if (hasLocalChanges()) await push()
        setStatus({ state: 'ok', at: Date.now(), error: null })
      }
    } catch (e) {
      setStatus({ state: 'error', error: e.message })
    } finally {
      running = null
    }
  })()
  return running
}

export async function createFamily() {
  const cred = newFamilyCredentials()
  actions.setFamily({ ...cred, version: 0, createdAt: Date.now() })
  track('family_create')
  lastSynced = null
  await syncNow()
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

export async function joinFamily({ cred, current, data }) {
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
