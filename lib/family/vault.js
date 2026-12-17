// Server side of family sharing: an encrypted "vault" per family.
// The server only ever sees: a hash of the family id, a hash of the write
// token, and AES-GCM ciphertext. It cannot read family data.
import { neon } from '@neondatabase/serverless'
import { createHash, timingSafeEqual } from 'node:crypto'

// Cap on one family's ciphertext (base64url characters): about 750 KB of JSON before encryption.
// A fully logged member-day is about 420 bytes, so 8 members logging every task every day reach it
// in about 7 months, 4 members in about 14; lighter use lasts years. Over the cap the PUT gets 413
// and the app says the history is too large to back up in full (nothing is trimmed yet).
export const MAX_CT = 1_000_000
const ID_RE = /^[0-9a-f]{64}$/
const B64U_RE = /^[A-Za-z0-9_-]+$/
const sha = (s) => createHash('sha256').update(s).digest('hex')
const same = (a, b) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b))

// In-memory store for local testing only (FAMILY_STORE=memory); production uses Neon.
const mem = globalThis.__familyMem || (globalThis.__familyMem = new Map())
const useMemory = () => process.env.FAMILY_STORE === 'memory'

export const validId = (id) => ID_RE.test(id || '')
export function validBox(b) {
  return Boolean(b) && typeof b.iv === 'string' && b.iv.length <= 32 && B64U_RE.test(b.iv) &&
    typeof b.ct === 'string' && b.ct.length > 0 && b.ct.length <= MAX_CT && B64U_RE.test(b.ct)
}
export function vaultConfigured() { return useMemory() || Boolean(process.env.DATABASE_URL) }

export async function getVault(idHash) {
  if (useMemory()) { const v = mem.get(idHash); return v ? { version: v.version, iv: v.iv, ct: v.ct } : null }
  const [row] = await neon(process.env.DATABASE_URL)`SELECT version, iv, ct FROM family_vaults WHERE id_hash = ${idHash}`
  return row || null
}

/** Optimistic write: succeeds only if baseVersion matches. Returns { status, version?, current? }. */
export async function putVault(idHash, { writeToken, baseVersion, iv, ct }) {
  const writeHash = sha(`zodiacsign-write:${writeToken}`)
  if (useMemory()) {
    const cur = mem.get(idHash)
    if (!cur) {
      if (baseVersion !== 0) return { status: 409, current: null }
      mem.set(idHash, { version: 1, iv, ct, writeHash })
      return { status: 200, version: 1 }
    }
    if (!same(cur.writeHash, writeHash)) return { status: 403 }
    if (cur.version !== baseVersion) return { status: 409, current: { version: cur.version, iv: cur.iv, ct: cur.ct } }
    mem.set(idHash, { ...cur, version: cur.version + 1, iv, ct })
    return { status: 200, version: cur.version + 1 }
  }
  const sql = neon(process.env.DATABASE_URL)
  if (baseVersion === 0) {
    const created = await sql`INSERT INTO family_vaults (id_hash, write_hash, iv, ct) VALUES (${idHash}, ${writeHash}, ${iv}, ${ct}) ON CONFLICT (id_hash) DO NOTHING RETURNING version`
    if (created.length) return { status: 200, version: created[0].version }
  }
  const updated = await sql`
    UPDATE family_vaults SET iv = ${iv}, ct = ${ct}, version = version + 1, updated_at = now()
    WHERE id_hash = ${idHash} AND write_hash = ${writeHash} AND version = ${baseVersion}
    RETURNING version`
  if (updated.length) return { status: 200, version: updated[0].version }
  const [cur] = await sql`SELECT version, iv, ct, write_hash FROM family_vaults WHERE id_hash = ${idHash}`
  if (!cur) return { status: 409, current: null }
  if (!same(cur.write_hash, writeHash)) return { status: 403 }
  return { status: 409, current: { version: cur.version, iv: cur.iv, ct: cur.ct } }
}

export async function deleteVault(idHash, writeToken) {
  const writeHash = sha(`zodiacsign-write:${writeToken}`)
  if (useMemory()) {
    const cur = mem.get(idHash)
    if (cur && same(cur.writeHash, writeHash)) { mem.delete(idHash); return true }
    return false
  }
  const rows = await neon(process.env.DATABASE_URL)`DELETE FROM family_vaults WHERE id_hash = ${idHash} AND write_hash = ${writeHash} RETURNING 1`
  return rows.length > 0
}
