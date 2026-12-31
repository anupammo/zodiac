// A neon()-compatible tagged-template client over node-postgres, for the database tests against a
// local Postgres. `pg` is not a dependency of the app: point PG_MODULE_DIR at a folder where it is
// installed (npm i --prefix <dir> pg).
import { createRequire } from 'node:module'
import path from 'node:path'

export function shim(connectionString) {
  const dir = process.env.PG_MODULE_DIR
  if (!dir) throw new Error('set PG_MODULE_DIR to a folder with node_modules/pg')
  const pg = createRequire(path.join(path.resolve(dir), 'package.json'))('pg')
  pg.types.setTypeParser(1082, (v) => v) // date as 'YYYY-MM-DD', like the Neon driver
  const pool = new pg.Pool({ connectionString, max: 4 })
  const sql = (strings, ...vals) => {
    let text = strings[0]
    vals.forEach((v, i) => { text += `$${i + 1}` + strings[i + 1] })
    let p = null
    const run = () => (p ||= pool.query({ text, values: vals }).then((r) => r.rows))
    return { then: (a, b) => run().then(a, b), catch: (b) => run().catch(b) }
  }
  sql.end = () => pool.end()
  return sql
}
