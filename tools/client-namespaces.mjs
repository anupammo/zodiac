// Which message namespaces the browser needs, worked out from the source: start at a
// route's files, follow every import (static, re-export and dynamic), and collect the
// useTranslations('…') namespaces of modules that run in the browser ('use client'
// files and everything they import). Server components read messages on the server
// and need nothing sent. Used by tests/unit/clientNamespaces.test.mjs to check the
// lists in i18n/clientNamespaces.js; run it directly to print what each route needs:
//   node tools/client-namespaces.mjs
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const ALL_NAMESPACES = Object.keys(JSON.parse(fs.readFileSync(path.join(ROOT, 'messages/en.json'), 'utf8')))

function resolveFile(from, spec) {
  let base
  if (spec.startsWith('@/')) base = path.join(ROOT, spec.slice(2))
  else if (spec.startsWith('./') || spec.startsWith('../')) base = path.resolve(path.dirname(from), spec)
  else return null // a package: none of them read the app's messages
  for (const c of [base, `${base}.js`, `${base}.mjs`, path.join(base, 'index.js')]) {
    if (/\.(js|mjs)$/.test(c) && fs.existsSync(c) && fs.statSync(c).isFile()) return c
  }
  return null
}

const cache = new Map()
function parse(file) {
  if (cache.has(file)) return cache.get(file)
  const src = fs.readFileSync(file, 'utf8')
  // Comments out, so an example in a comment is not taken for a real import or call.
  const code = src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`\\])\/\/[^\n]*/g, '$1')
  const client = /^\s*(['"])use client\1/.test(code)
  const imports = new Set()
  for (const m of code.matchAll(/(?:^|[\s;])(?:import|export)\s[^'"`;]*?\sfrom\s*['"]([^'"]+)['"]/g)) imports.add(m[1])
  for (const m of code.matchAll(/(?:^|[\s;])import\s*['"]([^'"]+)['"]/g)) imports.add(m[1])
  for (const m of code.matchAll(/\bimport\(\s*['"]([^'"]+)['"]\s*\)/g)) imports.add(m[1])
  const namespaces = new Set()
  for (const m of code.matchAll(/\buseTranslations\(\s*['"]([^'"]+)['"]/g)) namespaces.add(m[1].split('.')[0])
  // useTranslations() with no namespace reads keys as 'namespace.key'.
  if (/\buseTranslations\(\s*\)/.test(code)) {
    for (const m of code.matchAll(/['"`]([a-zA-Z]+)\.[a-zA-Z0-9_.]+['"`]/g)) if (ALL_NAMESPACES.includes(m[1])) namespaces.add(m[1])
  }
  const dynamicNs = /\buseTranslations\(\s*[^'")\s]/.test(code)
  const out = { client, imports: [...imports].map((s) => resolveFile(file, s)).filter(Boolean), namespaces, dynamicNs }
  cache.set(file, out)
  return out
}

/**
 * Namespaces needed in the browser by everything reachable from `entries` (absolute
 * paths). Returns { namespaces: Set, users: Map<namespace, Set<file>>, dynamic: [files] }.
 */
export function clientNamespaces(entries, { inClient = false } = {}) {
  const namespaces = new Set()
  const users = new Map()
  const dynamic = []
  const seen = new Set()
  const walk = (file, client) => {
    const key = `${file}|${client}`
    if (seen.has(key)) return
    seen.add(key)
    const info = parse(file)
    const isClient = client || info.client
    if (isClient) {
      for (const ns of info.namespaces) {
        namespaces.add(ns)
        if (!users.has(ns)) users.set(ns, new Set())
        users.get(ns).add(path.relative(ROOT, file))
      }
      if (info.dynamicNs) dynamic.push(path.relative(ROOT, file))
    }
    for (const f of info.imports) walk(f, isClient)
  }
  for (const e of entries) walk(e, inClient)
  return { namespaces, users, dynamic }
}

/**
 * A page with its folder's loading screen, if any. Next draws loading.js inside the same folder's
 * layout.js, so it reads that route's namespaces (ROUTE_NAMESPACES), not just the document's.
 */
export function routeEntries(file) {
  const loading = path.join(path.dirname(file), 'loading.js')
  return fs.existsSync(loading) ? [file, loading] : [file]
}

/** Every page under app/[locale], as { route: 'today' | 'signs/[slug]' | '' (home), file }. */
export function localePages() {
  const dir = path.join(ROOT, 'app/[locale]')
  const out = []
  const walk = (d) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name)
      if (e.isDirectory()) walk(p)
      else if (e.name === 'page.js') out.push({ route: path.relative(dir, d).split(path.sep).join('/'), file: p })
    }
  }
  walk(dir)
  return out.sort((a, b) => a.route.localeCompare(b.route))
}

/** Files drawn inside the document's own provider: the document itself and the boundaries around every page. */
export function documentEntries() {
  const dir = path.join(ROOT, 'app/[locale]')
  const out = [path.join(ROOT, 'components/LocaleDocument.js'), path.join(ROOT, 'app/global-not-found.js')]
  const walk = (d) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name)
      if (e.isDirectory()) walk(p)
      else if (/^(error|not-found|layout|template)\.js$/.test(e.name)) out.push(p)
    }
  }
  walk(dir)
  return out
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const doc = clientNamespaces(documentEntries())
  console.log('document:', [...doc.namespaces].sort().join(' '))
  for (const { route, file } of localePages()) {
    const r = clientNamespaces(routeEntries(file))
    const extra = [...r.namespaces].filter((n) => !doc.namespaces.has(n)).sort()
    console.log(`${route || '(home)'}:`, extra.join(' '))
  }
}
