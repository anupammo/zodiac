'use client'
// Client side of accounts: who is signed in, and two-way sync of the app data
// (profiles, family members, ritual logs, plans) with the account.
// The phone keeps working offline from its own copy; the account is a synced backup.
import { actions, getState, notePersist } from '@/lib/wellness/store'
import { sharedPart, mergeShared, syncError } from '@/lib/wellness/sync'
import { track } from '@/lib/analytics'
import { isCanonicalHost } from '@/lib/move/host'

export const accountsEnabled = process.env.NEXT_PUBLIC_ACCOUNTS === '1'
const KEY = 'zodiacsign.account'

// ── Local account meta: { user, version, lastUserId } ──────────────────────
function readMeta() { try { return JSON.parse(localStorage.getItem(KEY)) || {} } catch { return {} } }
function writeMeta(patch) {
  meta = { ...meta, ...patch }
  try { localStorage.setItem(KEY, JSON.stringify(meta)); notePersist(true, 'account') } catch { notePersist(false, 'account') }
  emit()
}
let meta = typeof window === 'undefined' ? {} : readMeta()

// ── Status for the UI ──────────────────────────────────────────────────────
let status = { state: 'idle', at: null, error: null } // idle | syncing | ok | error | offline
const listeners = new Set()
const emit = () => listeners.forEach((l) => l())
const setStatus = (patch) => { status = { ...status, ...patch }; emit() }
let view = { meta, status }
export const accountStore = {
  get: () => { if (view.meta !== meta || view.status !== status) view = { meta, status }; return view },
  server: () => ({ meta: {}, status }),
  subscribe: (l) => { listeners.add(l); return () => listeners.delete(l) },
}
export const signedIn = () => Boolean(meta.user)

const canon = (v) => JSON.stringify(v, (k, x) => (x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => a.localeCompare(b))) : x))
let lastSynced = null
export const hasLocalChanges = () => signedIn() && canon(sharedPart(getState())) !== lastSynced

const api = (path, init) => fetch(path, { cache: 'no-store', credentials: 'same-origin', ...init })

/** Remove API responses that older service workers stored (sign-in state, family data). */
export const dropApiCache = () => { if (typeof window !== 'undefined' && 'caches' in window) caches.delete('apis').catch(() => {}) }

/** Ask the server who is signed in. Handles first sign-in and switching accounts on this device. */
export async function refresh() {
  const res = await api('/api/me')
  if (!res.ok) throw new Error(`me ${res.status}`)
  const body = await res.json()
  if (!body.user) {
    if (meta.user) writeMeta({ user: null, version: 0 }) // signed out elsewhere or session ended
    return null
  }
  const u = body.user
  const switched = meta.lastUserId && meta.lastUserId !== u.id
  if (!meta.user || meta.user.id !== u.id) {
    if (switched) {
      // A different account than last time: show that account's data, don't mix the two.
      const r = await api('/api/me/data')
      if (r.ok) { const cur = await r.json(); actions.replaceShared(sharedPart(cur.data)); writeMeta({ version: cur.version }) }
      else actions.replaceShared(sharedPart({}))
      if (!r.ok) writeMeta({ version: 0 })
    } else {
      writeMeta({ version: 0 }) // first sign-in here: merge this phone's data into the account
    }
    track('account_signin', switched ? 'switch' : meta.lastUserId ? 'again' : 'first')
  }
  writeMeta({ user: { id: u.id, name: u.name, email: u.email, image: u.image }, lastUserId: u.id })
  lastSynced = null
  return u
}

async function push() {
  for (let attempt = 0; attempt < 4; attempt++) {
    const res = await api('/api/me/data', {
      method: 'PUT', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ baseVersion: meta.version || 0, data: sharedPart(getState()) }),
    })
    if (res.ok) {
      const { version } = await res.json()
      writeMeta({ version })
      lastSynced = canon(sharedPart(getState()))
      return
    }
    if (res.status === 409) {
      const { current } = await res.json()
      if (current) { actions.applyRemote(current.data, current.version); writeMeta({ version: current.version }) }
      else writeMeta({ version: 0 })
      continue
    }
    if (res.status === 401) { writeMeta({ user: null, version: 0 }); throw new Error('signed-out') }
    throw await syncError(res, 'push')
  }
  throw new Error('conflict')
}

async function pull() {
  const res = await api(`/api/me/data?v=${meta.version || 0}`)
  if (res.status === 204) { if (lastSynced === null) lastSynced = canon(sharedPart(getState())); return }
  if (res.status === 404) return push() // nothing saved in the account yet
  if (res.status === 401) { writeMeta({ user: null, version: 0 }); throw new Error('signed-out') }
  if (!res.ok) throw await syncError(res, 'pull')
  const cur = await res.json()
  const merged = actions.applyRemote(cur.data, cur.version)
  writeMeta({ version: cur.version })
  if (canon(merged) !== canon(mergeShared(sharedPart(cur.data), sharedPart(cur.data)))) await push() // we have changes the account lacks
  else lastSynced = canon(sharedPart(getState()))
}

let running = null
/** Pull, merge and push if needed. Safe to call often; calls are serialised. */
export function syncNow() {
  if (running) return running
  if (!signedIn()) return Promise.resolve()
  if (typeof navigator !== 'undefined' && navigator.onLine === false) { setStatus({ state: 'offline' }); return Promise.resolve() }
  setStatus({ state: 'syncing' })
  running = (async () => {
    try {
      if (meta.version) await pull(); else await push()
      if (hasLocalChanges()) await push()
      setStatus({ state: 'ok', at: Date.now(), error: null })
    } catch (e) {
      setStatus({ state: 'error', error: e.code || e.message })
      if (e.message !== 'signed-out') track('sync_error', `account-${e.code || (e instanceof TypeError ? 'network' : 'other')}`)
    } finally {
      running = null
    }
  })()
  return running
}

/** Start Google sign-in; comes back to `returnTo` (a path on this site). */
export async function signInWithGoogle(returnTo) {
  // Google always returns to the canonical address, so a sign-in started on an old one can't
  // finish there ("State cookie was missing"). Move this phone's data first; the move page
  // then offers sign-in on the canonical address (docs/MOVE.md).
  if (!isCanonicalHost(window.location.host)) {
    const { startMove } = await import('@/lib/move/client')
    await startMove({ signIn: true })
    return
  }
  track('account_signin_start')
  const { signIn } = await import('next-auth/react')
  const sep = returnTo.includes('?') ? '&' : '?'
  await signIn('google', { callbackUrl: `${returnTo}${sep}signedin=1` })
}

/** Sign out on this device. The data stays on this phone; it stays in the account too. */
export async function signOutHere() {
  const { signOut } = await import('next-auth/react')
  await signOut({ redirect: false }).catch(() => {})
  dropApiCache()
  writeMeta({ user: null, version: 0 })
  lastSynced = null
  setStatus({ state: 'idle', at: null, error: null })
  track('account_signout')
}

export async function signOutEverywhere() {
  const res = await api('/api/me/signout-all', { method: 'POST' })
  if (!res.ok && res.status !== 401) throw new Error(`signout-all ${res.status}`)
  await signOutHere()
}

/** Deletes the account and its data on the server. This phone keeps its own copy. */
export async function deleteAccount() {
  const res = await api('/api/me', { method: 'DELETE' })
  if (!res.ok && res.status !== 401) throw new Error(`delete ${res.status}`)
  track('account_delete')
  dropApiCache()
  await signOutHere()
  writeMeta({ lastUserId: null })
}
