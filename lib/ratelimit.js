// Server-only: simple fixed-window rate limits shared by every serverless instance.
// The caller's network address is never stored: it is hashed with a secret salt and the
// UTC day, so the hash changes daily and cannot be reversed. Rows older than a day are
// deleted as new ones are written.
import { neon } from '@neondatabase/serverless'
import { createHash, hkdfSync } from 'node:crypto'
import { NextResponse } from 'next/server'

// name → [max requests, window in seconds]
export const LIMITS = {
  count: [120, 60], // anonymous usage counters
  ref: [10, 60], // invite joins and look-ups
  family: [120, 60], // encrypted family copy
  push: [20, 60], // subscribe, pause, test
  pushping: [30, 60], // app seen, notification opened or dismissed
  feedback: [5, 600],
  account: [120, 60], // account status, sync, export and delete
}

// The salt for address hashes. RATE_LIMIT_SECRET wins when set (an override; hashes are exactly as
// before). Otherwise it is derived from NEXTAUTH_SECRET with HKDF-SHA256 and a fixed label, so no new
// secret is needed: the result is one-way (it reveals nothing about NEXTAUTH_SECRET) and domain-
// separated (no other use of NEXTAUTH_SECRET produces it). Only when neither is set does it fall back
// (derived from CRON_SECRET, or a constant) and warn, once per process.
export const SALT_LABEL = 'zodiac/ratelimit/v1'
const WARNED = Symbol.for('zodiac.ratelimit.warned') // on globalThis: every route bundle shares it
let memo = null

/** HKDF-SHA256(ikm, no salt, info = label) as 64 hex characters; never equal to `ikm` itself. */
export function deriveSalt(ikm, label = SALT_LABEL) {
  const out = (info) => Buffer.from(hkdfSync('sha256', String(ikm), Buffer.alloc(0), info, 32)).toString('hex')
  const v = out(label)
  return v === String(ikm) ? out(`${label}/again`) : v // only if someone set the secret to its own derivation
}

/** The salt and where it came from: 'override' | 'nextauth' | 'fallback'. */
export function saltSource(env = process.env) {
  if (env.RATE_LIMIT_SECRET) return { source: 'override', salt: env.RATE_LIMIT_SECRET }
  if (env.NEXTAUTH_SECRET) return { source: 'nextauth', salt: deriveSalt(env.NEXTAUTH_SECRET) }
  return { source: 'fallback', salt: env.CRON_SECRET ? deriveSalt(env.CRON_SECRET) : 'zodiacsign' }
}

const SECRET = () => {
  const env = process.env
  const k = `${env.RATE_LIMIT_SECRET || ''}\0${env.NEXTAUTH_SECRET || ''}\0${env.CRON_SECRET || ''}`
  if (memo?.k !== k) memo = { k, ...saltSource(env) }
  if (memo.source === 'fallback' && !globalThis[WARNED] && env.NODE_ENV === 'production' && env.DATABASE_URL) {
    // Not fatal: the daily salt still changes every day.
    globalThis[WARNED] = true
    console.warn('rate limit: neither RATE_LIMIT_SECRET nor NEXTAUTH_SECRET is set; address hashes use a fallback salt')
  }
  return memo.salt
}

export function clientAddress(request) {
  const h = request.headers
  const fwd = h.get('x-forwarded-for')
  return (fwd ? fwd.split(',')[0] : h.get('x-real-ip') || '').trim() || 'unknown'
}

export function bucketKey(name, address, now = new Date()) {
  const day = now.toISOString().slice(0, 10)
  return `${name}:${createHash('sha256').update(`${SECRET()}|${day}|${address}`).digest('hex').slice(0, 32)}`
}

// Buckets this server instance has already seen go over their limit, until their window ends: the
// count only grows within a window, so the answer stays 429 and the database need not be asked
// again (a flood from one address costs one write per window per instance, not one per request).
const over = new Map() // bucket|window_start → window end (s)
function overUntil(k, nowSec) {
  const end = over.get(k)
  if (end == null) return 0
  if (end > nowSec) return end
  over.delete(k)
  return 0
}

/** Counts one hit. Returns { ok, retryAfter }. Fails open if the database is unreachable. */
export async function hit(name, address, { now = new Date(), sql } = {}) {
  const [max, windowSec] = LIMITS[name] || [60, 60]
  if (!process.env.DATABASE_URL && !sql) return { ok: true, retryAfter: 0 }
  const start = Math.floor(now.getTime() / 1000 / windowSec) * windowSec
  const key = bucketKey(name, address, now)
  const nowSec = Math.floor(now.getTime() / 1000)
  const known = overUntil(`${key}|${start}`, nowSec)
  if (known) return { ok: false, retryAfter: known - nowSec }
  try {
    const db = sql || neon(process.env.DATABASE_URL)
    const rows = await db`INSERT INTO rate_hits (bucket, window_start, n) VALUES (${key}, to_timestamp(${start}), 1)
      ON CONFLICT (bucket, window_start) DO UPDATE SET n = rate_hits.n + 1 RETURNING n`
    if (Math.random() < 0.02) await db`DELETE FROM rate_hits WHERE window_start < now() - interval '1 day'`
    const n = Number(rows[0]?.n || 0)
    if (n <= max) return { ok: true, retryAfter: 0 }
    if (over.size >= 10000) over.clear()
    over.set(`${key}|${start}`, start + windowSec)
    return { ok: false, retryAfter: start + windowSec - nowSec }
  } catch (e) {
    console.error('rate limit check failed', e.message)
    return { ok: true, retryAfter: 0 }
  }
}

/** Returns a 429 response when the caller is over the limit, otherwise null. */
export async function limited(request, name) {
  const r = await hit(name, clientAddress(request))
  if (r.ok) return null
  return NextResponse.json({ error: 'too many requests' }, { status: 429, headers: { 'Retry-After': String(Math.max(1, r.retryAfter)) } })
}
