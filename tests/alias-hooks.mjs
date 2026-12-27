// Module hooks registered by tests/alias.mjs.
import { pathToFileURL, fileURLToPath } from 'node:url'
import fs from 'node:fs'

const ROOT_URL = new URL('../', import.meta.url).href // repository root, with a trailing slash
const ROOT = fileURLToPath(ROOT_URL)

function tryFile(p) {
  for (const c of [p, p + '.js', p + '.mjs', p + '/index.js']) if (fs.existsSync(c) && fs.statSync(c).isFile()) return c
  return null
}
const found = (f) => ({ url: pathToFileURL(f).href, shortCircuit: true, ...(f.endsWith('.json') ? { importAttributes: { type: 'json' } } : {}) })

export async function resolve(spec, ctx, next) {
  // '@/lib/x' → <root>/lib/x(.js)
  if (spec.startsWith('@/')) {
    const f = tryFile(ROOT + spec.slice(2))
    if (f) return found(f)
  }
  // Extensionless relative imports inside the app ('./schedule').
  if ((spec.startsWith('./') || spec.startsWith('../')) && ctx.parentURL?.startsWith(ROOT_URL) && !ctx.parentURL.includes('/node_modules/')) {
    const f = tryFile(fileURLToPath(new URL(spec, ctx.parentURL)))
    if (f) return found(f)
  }
  // Bare 'next/server', 'next-auth/jwt' … (CJS subpath files without an exports map).
  if (/^(next|next-auth)\/[a-z/-]+$/.test(spec)) {
    const f = tryFile(ROOT + 'node_modules/' + spec)
    if (f) return { url: pathToFileURL(f).href, shortCircuit: true }
  }
  return next(spec, ctx)
}

export async function load(url, ctx, next) {
  if (url.endsWith('.json')) return next(url, { ...ctx, importAttributes: { type: 'json' } })
  // The app's own .js files are ES modules (package.json has no "type": "module").
  if (url.startsWith(ROOT_URL) && url.endsWith('.js') && !url.includes('/node_modules/')) {
    const r = await next(url, { ...ctx, format: 'module' })
    return { ...r, format: 'module' }
  }
  return next(url, ctx)
}
