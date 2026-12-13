'use client'
// Invite links: each device gets a random 8-character code. A new device that
// arrives through ?ref=CODE is counted once on the server (hashed device id).
// Nothing personal is sent: only the code and a random device id.
import { actions, getState } from './store'
import { track } from '@/lib/analytics'

const ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789'
export const CODE_RE = /^[A-Za-z0-9]{8}$/
const REFRESH_MS = 3 * 60 * 60 * 1000

export function randomCode(n = 8) {
  const bytes = crypto.getRandomValues(new Uint8Array(n))
  return Array.from(bytes, (b) => ALPHA[b % ALPHA.length]).join('')
}

function base() {
  const s = getState()
  if (s?.referral?.code && s.referral.device) return s.referral
  const r = { code: randomCode(8), device: randomCode(22), via: null, sent: false, dates: [], checkedAt: 0, ...(s?.referral || {}) }
  if (!r.code) r.code = randomCode(8)
  if (!r.device) r.device = randomCode(22)
  actions.setReferral(r)
  return r
}

/** This device's invite code (created on first use). */
export function myCode() { return base().code }

export function withRef(url, code = myCode()) {
  try { const u = new URL(url, window.location.origin); u.searchParams.set('ref', code); return u.toString() } catch { return url }
}

async function sendJoin(code, device) {
  const res = await fetch('/api/referral/join', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ code, device }) })
  if (res.ok || res.status === 409) actions.setReferral({ sent: true })
}

/** Called on every page load: records an arrival through a friend's link (new devices only). */
export async function captureRef() {
  const url = new URL(window.location.href)
  const ref = url.searchParams.get('ref')
  if (ref) {
    url.searchParams.delete('ref')
    window.history.replaceState(window.history.state, '', url.pathname + (url.search || '') + url.hash)
  }
  const s = getState()
  const r = s?.referral
  // Retry a join that could not be sent earlier (offline).
  if (r?.via && !r.sent) { try { await sendJoin(r.via, r.device) } catch { /* later */ } return }
  if (!ref || !CODE_RE.test(ref) || r?.via) return
  if ((s?.members?.length || 0) > 0 || r?.code === ref) return // existing users and own links don't count
  const mine = base()
  actions.setReferral({ via: ref, sent: false })
  track('ref_join')
  try { await sendJoin(ref, mine.device) } catch { /* retried next load */ }
}

/** Refreshes how many friends joined through this device's link. */
export async function refreshJoins(force = false) {
  const r = getState()?.referral
  if (!r?.code || (!force && Date.now() - (r.checkedAt || 0) < REFRESH_MS)) return r
  try {
    const res = await fetch(`/api/referral/${r.code}`)
    if (!res.ok) return r
    const { dates } = await res.json()
    if (Array.isArray(dates)) actions.setReferral({ dates: dates.filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d)).slice(0, 50), checkedAt: Date.now() })
  } catch { /* offline */ }
  return getState()?.referral
}
