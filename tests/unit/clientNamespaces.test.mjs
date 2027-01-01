// Every page gets the message namespaces its client components use, and no more
// (i18n/clientNamespaces.js). A missing one would show "namespace.key" on screen.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { clientNamespaces, documentEntries, localePages, routeEntries, ROOT } from '../../tools/client-namespaces.mjs'
import { DOCUMENT_NAMESPACES, ROUTE_NAMESPACES, pickMessages } from '../../i18n/clientNamespaces.js'

const doc = clientNamespaces(documentEntries())
const where = (r, ns) => [...(r.users.get(ns) || [])].join(', ')

// The route lists that reach a page: its folder's and every enclosing folder's.
function provided(route) {
  const out = new Set(DOCUMENT_NAMESPACES)
  const parts = route ? route.split('/') : []
  for (let i = 0; i <= parts.length; i++) {
    const key = parts.slice(0, i).join('/')
    if (i === 0 && route) continue // '' is the home page only
    for (const ns of ROUTE_NAMESPACES[key] || []) out.add(ns)
  }
  return out
}

test('the document provider holds what the nav, app-wide helpers and boundaries use', () => {
  const missing = [...doc.namespaces].filter((ns) => !DOCUMENT_NAMESPACES.includes(ns))
  assert.deepEqual(missing, [], missing.map((ns) => `DOCUMENT_NAMESPACES needs '${ns}' (${where(doc, ns)})`).join('\n'))
  const unused = DOCUMENT_NAMESPACES.filter((ns) => !doc.namespaces.has(ns))
  assert.deepEqual(unused, [], `DOCUMENT_NAMESPACES no longer needs: ${unused.join(', ')}`)
  assert.deepEqual(doc.dynamic, [], 'useTranslations needs a literal namespace')
})

test('every page gets the namespaces its client components use, and none it does not', () => {
  const pages = localePages()
  assert.ok(pages.length >= 20, 'found the pages')
  for (const { route, file } of pages) {
    const r = clientNamespaces(routeEntries(file))
    const have = provided(route)
    const missing = [...r.namespaces].filter((ns) => !have.has(ns))
    assert.deepEqual(missing, [], `/${route}: ROUTE_NAMESPACES['${route}'] needs ${missing.map((ns) => `'${ns}' (${where(r, ns)})`).join(', ')}`)
    assert.deepEqual(r.dynamic, [], `/${route}: useTranslations needs a literal namespace`)
    const own = ROUTE_NAMESPACES[route]
    assert.ok(own, `ROUTE_NAMESPACES has no entry for '${route}'`)
    const needed = new Set([...r.namespaces])
    // A folder's list also serves the folders inside it.
    for (const p of pages) if (p.route.startsWith(`${route}/`)) for (const ns of clientNamespaces(routeEntries(p.file)).namespaces) needed.add(ns)
    const unused = own.filter((ns) => !needed.has(ns) || DOCUMENT_NAMESPACES.includes(ns))
    assert.deepEqual(unused, [], `/${route}: ROUTE_NAMESPACES['${route}'] no longer needs ${unused.join(', ')}`)
  }
})

test('each route list is applied by the page or its folder layout', () => {
  for (const { route, file } of localePages()) {
    if (!ROUTE_NAMESPACES[route]?.length) continue
    const layout = path.join(path.dirname(file), 'layout.js')
    const src = route ? (fs.existsSync(layout) ? fs.readFileSync(layout, 'utf8') : '') : fs.readFileSync(file, 'utf8')
    const call = route ? `routeLayout('${route}')` : 'route=""'
    assert.ok(src.includes(call), `${path.relative(ROOT, route ? layout : file)} must apply ROUTE_NAMESPACES['${route}'] (${call})`)
  }
})

test('every listed namespace exists in all three languages', () => {
  const names = new Set([...DOCUMENT_NAMESPACES, ...Object.values(ROUTE_NAMESPACES).flat()])
  for (const locale of ['en', 'hi', 'bn']) {
    const messages = JSON.parse(fs.readFileSync(path.join(ROOT, `messages/${locale}.json`), 'utf8'))
    const picked = pickMessages(messages, [...names])
    for (const ns of names) assert.ok(picked[ns] && typeof picked[ns] === 'object', `${locale}: no '${ns}'`)
    // The 'status' strings StatusSync reads.
    assert.equal(typeof picked.status.smart.morning, 'string')
    assert.equal(typeof picked.status.mantraTask, 'string')
    for (const [id, b] of Object.entries(picked.status.badges)) assert.equal(typeof b.name, 'string', `${locale}: badges.${id}.name`)
  }
})
