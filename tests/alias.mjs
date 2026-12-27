// Preload for the unit tests: node --import ./tests/alias.mjs --test ...
// Maps '@/...' to the repository root (as jsconfig.json does for Next.js) and loads the
// app's .js files as ES modules. Dates are read in UTC so results match on every machine.
import { register } from 'node:module'

process.env.TZ = 'UTC'
register('./alias-hooks.mjs', import.meta.url)
