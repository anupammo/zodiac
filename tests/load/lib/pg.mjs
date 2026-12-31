// Local Postgres helpers for the load harness (tests/load). Never points at Neon: the
// connection string must be a local socket or localhost (see assertLocal).
//
// `pg` is not a dependency of the app. The harness loads it from PG_MODULE_DIR (a folder whose
// node_modules has pg, e.g. one made with `npm i --prefix /tmp/pgdeps pg`) or, failing that,
// from the normal resolution (`npm i --no-save pg`).
import { createRequire } from 'node:module'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..')

export function loadPg() {
  const tries = []
  if (process.env.PG_MODULE_DIR) tries.push(path.join(path.resolve(process.env.PG_MODULE_DIR), 'package.json'))
  tries.push(path.join(ROOT, 'package.json'))
  for (const base of tries) {
    try { return createRequire(base)('pg') } catch { /* next */ }
  }
  throw new Error('The load harness needs the `pg` package: set PG_MODULE_DIR to a folder with node_modules/pg, or run `npm i --no-save pg`.')
}

/** Default: the local socket in /tmp, port 55432, user postgres. Override with LOAD_PG (a URL). */
export function pgUrl(db) {
  const base = process.env.LOAD_PG || 'postgresql://postgres@localhost/postgres?host=/tmp&port=55432'
  const u = new URL(base)
  u.pathname = `/${db}`
  return u.toString()
}

export function assertLocal(url) {
  const u = new URL(url)
  const host = u.hostname || u.searchParams.get('host') || ''
  const ok = host === '' || host === 'localhost' || host === '127.0.0.1' || host === '::1' || host.startsWith('/') || u.searchParams.get('host')?.startsWith('/')
  if (!ok || /neon\.tech|neon\.build/i.test(url)) throw new Error(`refusing to run the load harness against a non-local database (${u.hostname})`)
}

/** Creates `db` if missing and applies tests/load/base-schema.sql + neon/migrations/*.sql (idempotent). */
export async function prepareDb(db, { reset = false } = {}) {
  const pg = loadPg()
  const admin = new pg.Client({ connectionString: pgUrl('postgres') })
  assertLocal(pgUrl(db))
  if (!/^[a-z0-9_]+$/.test(db) || db === 'signpush' || db === 'postgres') throw new Error(`bad database name ${db}`)
  await admin.connect()
  try {
    const have = await admin.query('SELECT 1 FROM pg_database WHERE datname = $1', [db])
    if (have.rows.length && reset) await admin.query(`DROP DATABASE ${db}`)
    if (!have.rows.length || reset) await admin.query(`CREATE DATABASE ${db}`)
  } finally { await admin.end() }
  const c = new pg.Client({ connectionString: pgUrl(db) })
  await c.connect()
  try {
    await c.query('SET client_min_messages = warning')
    const files = [path.join(ROOT, 'tests/load/base-schema.sql'),
      ...fs.readdirSync(path.join(ROOT, 'neon/migrations')).filter((f) => f.endsWith('.sql')).sort().map((f) => path.join(ROOT, 'neon/migrations', f))]
    for (const f of files) await c.query(fs.readFileSync(f, 'utf8'))
    return files.map((f) => path.relative(ROOT, f))
  } finally { await c.end() }
}

/**
 * A neon()-compatible tagged-template client over node-postgres (the shape lib/push/server.js
 * __setDb expects), that counts round trips and can add a fixed delay to each one to stand in
 * for the HTTP hop to Neon (`rttMs`).
 */
export function shim(connectionString, { rttMs = 0, max = 8 } = {}) {
  assertLocal(connectionString)
  const pg = loadPg()
  pg.types.setTypeParser(1082, (v) => v) // date as 'YYYY-MM-DD', like the Neon driver
  const pool = new pg.Pool({ connectionString, max })
  const stats = { queries: 0, ms: 0, byVerb: {} }
  const wait = () => (rttMs > 0 ? new Promise((r) => setTimeout(r, rttMs)) : null)
  const build = (strings, vals) => {
    let text = strings[0]
    vals.forEach((v, i) => { text += `$${i + 1}` + strings[i + 1] })
    return { text, values: vals }
  }
  const note = (text, t0) => {
    stats.queries++
    stats.ms += performance.now() - t0
    const verb = (text.trim().match(/^\w+/)?.[0] || '?').toUpperCase()
    stats.byVerb[verb] = (stats.byVerb[verb] || 0) + 1
  }
  const sql = (strings, ...vals) => {
    const q = build(strings, vals)
    let p = null
    const run = () => (p ||= (async () => {
      const t0 = performance.now()
      await wait()
      const r = await pool.query(q)
      note(q.text, t0)
      return r.rows
    })())
    return { __q: q, then: (a, b) => run().then(a, b), catch: (b) => run().catch(b) }
  }
  sql.transaction = async (queries) => {
    const t0 = performance.now()
    await wait()
    const c = await pool.connect()
    try {
      await c.query('BEGIN')
      const out = []
      for (const q of queries) out.push((await c.query(q.__q)).rows)
      await c.query('COMMIT')
      note('TRANSACTION', t0)
      return out
    } catch (e) { await c.query('ROLLBACK'); throw e } finally { c.release() }
  }
  sql.raw = (text, values) => pool.query(text, values)
  sql.stats = stats
  sql.resetStats = () => { stats.queries = 0; stats.ms = 0; stats.byVerb = {} }
  sql.end = () => pool.end()
  return sql
}
