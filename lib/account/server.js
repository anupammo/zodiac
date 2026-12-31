// Server side of accounts: users and each account's synced app data.
// Data is stored readable by the server (owner's decision, 17 Dec 2026) and is
// removed completely when the account is deleted.
import { neon } from '@neondatabase/serverless'

// Cap on one account's synced JSON. A fully logged member-day is about 420 bytes, so 8 members
// logging every task every day reach it in about 10 months, 4 members in about 20; lighter use
// lasts years. Over the cap the PUT gets 413 and the app says the history is too large to back up
// in full (nothing is trimmed yet).
export const MAX_BYTES = 1_000_000

// In-memory store for local testing only (ACCOUNT_STORE=memory); production uses Neon.
const mem = globalThis.__accountMem || (globalThis.__accountMem = { users: new Map(), data: new Map() })
const useMemory = () => process.env.ACCOUNT_STORE === 'memory'
// Tests point the store at a local Postgres through a neon()-compatible client.
let testDb = null
export function __setDb(sql) { testDb = sql }
export const db = () => testDb || neon(process.env.DATABASE_URL)

export const accountsConfigured = () => Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET && process.env.NEXTAUTH_SECRET) || testLoginEnabled()
/** A password-less test sign-in for local end-to-end tests. Never available on Vercel. */
export const testLoginEnabled = () => process.env.AUTH_TEST_LOGIN === '1' && !process.env.VERCEL && (useMemory() || Boolean(process.env.DATABASE_URL))

const clip = (s, n) => (typeof s === 'string' ? s.slice(0, n) : null)

/** Create or refresh the user for a Google account. Returns { id, tokenVersion }. */
export async function upsertUser({ sub, email, name, image }) {
  const row = { email: clip(email, 320), name: clip(name, 120), image: clip(image, 500) }
  if (useMemory()) {
    let u = [...mem.users.values()].find((x) => x.sub === sub)
    if (!u) { u = { id: crypto.randomUUID(), sub, tokenVersion: 0, createdAt: new Date().toISOString() }; mem.users.set(u.id, u) }
    Object.assign(u, row)
    return { id: u.id, tokenVersion: u.tokenVersion }
  }
  const [u] = await db()`
    INSERT INTO users (google_sub, email, name, image) VALUES (${sub}, ${row.email}, ${row.name}, ${row.image})
    ON CONFLICT (google_sub) DO UPDATE SET email = EXCLUDED.email, name = EXCLUDED.name, image = EXCLUDED.image, last_seen = now()
    RETURNING id, token_version`
  return { id: u.id, tokenVersion: u.token_version }
}

export async function getUser(id) {
  if (useMemory()) { const u = mem.users.get(id); return u ? { id: u.id, email: u.email, name: u.name, image: u.image, tokenVersion: u.tokenVersion, createdAt: u.createdAt } : null }
  const [u] = await db()`SELECT id, email, name, image, token_version, created_at FROM users WHERE id = ${id}`
  return u ? { id: u.id, email: u.email, name: u.name, image: u.image, tokenVersion: u.token_version, createdAt: u.created_at } : null
}

/** Activity clock for the 3-year retention rule (lib/account/retention.js): at most one write a day. */
export async function touchUser(id) {
  if (useMemory()) return
  await db()`UPDATE users SET last_seen = now() WHERE id = ${id} AND last_seen < now() - interval '1 day'`
}

export async function getData(userId) {
  if (useMemory()) return mem.data.get(userId) || null
  const [r] = await db()`SELECT data, version, updated_at FROM user_data WHERE user_id = ${userId}`
  return r ? { data: r.data, version: r.version, updatedAt: r.updated_at } : null
}

/** Optimistic write: succeeds only if baseVersion matches. Returns { status, version?, current? }. */
export async function putData(userId, { baseVersion, data }) {
  const json = JSON.stringify(data)
  const bytes = Buffer.byteLength(json)
  if (bytes > MAX_BYTES) return { status: 413 }
  if (useMemory()) {
    const cur = mem.data.get(userId)
    if ((cur?.version || 0) !== baseVersion) return { status: 409, current: cur || null }
    const next = { data, version: baseVersion + 1, updatedAt: new Date().toISOString() }
    mem.data.set(userId, next)
    return { status: 200, version: next.version }
  }
  const sql = db()
  if (baseVersion === 0) {
    const created = await sql`INSERT INTO user_data (user_id, data, bytes) VALUES (${userId}, ${json}::jsonb, ${bytes}) ON CONFLICT (user_id) DO NOTHING RETURNING version`
    if (created.length) return { status: 200, version: created[0].version }
  }
  const updated = await sql`
    UPDATE user_data SET data = ${json}::jsonb, bytes = ${bytes}, version = version + 1, updated_at = now()
    WHERE user_id = ${userId} AND version = ${baseVersion} RETURNING version`
  if (updated.length) return { status: 200, version: updated[0].version }
  return { status: 409, current: await getData(userId) }
}

/** "Sign out on all devices": sessions issued before this are refused. */
export async function bumpTokenVersion(userId) {
  if (useMemory()) { const u = mem.users.get(userId); if (u) u.tokenVersion++; return }
  await db()`UPDATE users SET token_version = token_version + 1 WHERE id = ${userId}`
}

/** Deletes the account, its data and its notification subscriptions. */
export async function deleteUser(userId) {
  if (useMemory()) { mem.users.delete(userId); mem.data.delete(userId); return true }
  const sql = db()
  // push_reminders rows go with their subscription (ON DELETE CASCADE in the push schema).
  await sql`DELETE FROM push_subscriptions WHERE user_id = ${userId}`
  const rows = await sql`DELETE FROM users WHERE id = ${userId} RETURNING 1`
  return rows.length > 0
}

/** Links a notification subscription to the signed-in user (so account deletion removes it). */
export async function linkSubscription(endpoint, userId) {
  if (useMemory() || !endpoint) return
  await db()`UPDATE push_subscriptions SET user_id = ${userId} WHERE endpoint = ${endpoint}`
}
