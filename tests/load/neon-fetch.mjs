// Preload for `next start` in the HTTP load test (tests/load/http.mjs):
//   NODE_OPTIONS="--import /abs/path/tests/load/neon-fetch.mjs"
// The app talks to Neon with @neondatabase/serverless, which sends each query as an HTTPS POST
// to https://api.<host>/sql. This wraps global fetch so that requests to a *.load.invalid host
// are answered by a LOCAL Postgres (LOAD_NEON_PG) instead, in the same JSON shape Neon returns.
// Every other request goes to the real fetch. Optional LOAD_NEON_RTT_MS adds a delay per query.
import http from 'node:http'
import { loadPg, assertLocal } from './lib/pg.mjs'

const target = process.env.LOAD_NEON_PG
if (!target) throw new Error('neon-fetch.mjs: set LOAD_NEON_PG to a local Postgres URL')
assertLocal(target)
const pg = loadPg()
const pool = new pg.Pool({ connectionString: target, max: Number(process.env.LOAD_NEON_POOL || 20) })
const RTT = Number(process.env.LOAD_NEON_RTT_MS || 0)
const textTypes = { getTypeParser: () => (v) => v } // Neon-Raw-Text-Output: values come back as text
const realFetch = globalThis.fetch
const stats = { queries: 0, errors: 0 }
// Query count for the harness: GET http://127.0.0.1:$LOAD_NEON_STATS_PORT/ → {"queries":n,"errors":n}
if (process.env.LOAD_NEON_STATS_PORT) {
  http.createServer((req, res) => { res.setHeader('content-type', 'application/json'); res.end(JSON.stringify(stats)) })
    .on('error', () => {}).listen(Number(process.env.LOAD_NEON_STATS_PORT), '127.0.0.1').unref()
}

const shape = (r) => ({ command: r.command, rowCount: r.rowCount, fields: r.fields.map((f) => ({ name: f.name, dataTypeID: f.dataTypeID })), rows: r.rows, rowAsArray: true })
const run = (c, q) => c.query({ text: q.query, values: q.params, rowMode: 'array', types: textTypes })

globalThis.fetch = async function fetch(input, init) {
  const url = typeof input === 'string' ? input : input?.url || String(input)
  let u
  try { u = new URL(url) } catch { return realFetch(input, init) }
  if (!u.hostname.endsWith('.load.invalid') || u.pathname !== '/sql') return realFetch(input, init)
  const body = JSON.parse(init?.body || '{}')
  if (RTT) await new Promise((r) => setTimeout(r, RTT))
  stats.queries++
  try {
    if (Array.isArray(body.queries)) {
      const c = await pool.connect()
      try {
        await c.query('BEGIN')
        const results = []
        for (const q of body.queries) results.push(shape(await run(c, q)))
        await c.query('COMMIT')
        return Response.json({ results })
      } catch (e) { await c.query('ROLLBACK').catch(() => {}); throw e } finally { c.release() }
    }
    return Response.json(shape(await run(pool, body)))
  } catch (e) {
    stats.errors++
    return Response.json({ message: e.message, code: e.code, severity: e.severity }, { status: 400 })
  }
}
