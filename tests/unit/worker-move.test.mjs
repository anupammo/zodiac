// The service worker's "Done ✓" action before and after the move (worker/index.js doneUrl,
// docs/MOVE.md): queued here as before, or, once this address has moved, opened on the new
// address with the tick in the #fragment. Run: npm test
import { test } from 'node:test'
import assert from 'node:assert/strict'

const store = new Map() // the zs-app cache: key → JSON text
const opened = []
const shown = []
const handlers = {}
globalThis.self = {
  location: { origin: 'https://old.example' },
  addEventListener: (type, fn) => { handlers[type] = fn },
  registration: { showNotification: async (title, o) => { shown.push({ title, ...o }) }, pushManager: { getSubscription: async () => null }, sync: null },
  clients: { openWindow: async (u) => { opened.push(u) }, matchAll: async () => [] },
  navigator: {},
}
globalThis.caches = {
  open: async () => ({
    match: async (k) => (store.has(k) ? new Response(store.get(k)) : undefined),
    put: async (k, r) => { store.set(k, await r.text()) },
  }),
  has: async () => false,
  delete: async () => false,
}
globalThis.fetch = async () => new Response('{}')
await import('@/worker/index.js')

const day = (() => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` })()
async function tapDone(lang) {
  const waits = []
  handlers.notificationclick({
    action: 'done:mantra', notification: { close() {}, tag: 'mantra', data: { kind: 'mantra', lang, confirm: true } },
    waitUntil: (p) => waits.push(p),
  })
  await Promise.all(waits)
}

test('before the move: a Done tap is queued for this address and confirmed quietly', async () => {
  store.set('/__zs/status.json', JSON.stringify({ memberId: 'a1', labels: { logged: 'Done ✓' } }))
  await tapDone('en')
  assert.deepEqual(JSON.parse(store.get('/__zs/ops.json')), [{ memberId: 'a1', task: 'mantra', set: true, date: day }])
  assert.equal(opened.length, 0)
  assert.equal(shown.at(-1).title, 'Done ✓')
})

test('after the move: the tap opens Today on the new address with the tick, nothing is queued here', async () => {
  store.set('/__zs/ops.json', '[]')
  store.set('/__zs/moved.json', JSON.stringify({ to: 'https://new.example', at: 1 }))
  const before = shown.length
  await tapDone('hi')
  assert.deepEqual(opened, [`https://new.example/hi/today#zs-done=mantra.a1.${day}`])
  assert.equal(store.get('/__zs/ops.json'), '[]')
  assert.equal(shown.length, before)
  await tapDone('en')
  assert.equal(opened.at(-1), `https://new.example/today#zs-done=mantra.a1.${day}`)
})

test('a marker naming this same address, or no valid origin, keeps the old behaviour', async () => {
  for (const to of ['https://old.example', 'not a url', null]) {
    store.set('/__zs/moved.json', JSON.stringify({ to }))
    store.set('/__zs/ops.json', '[]')
    const n = opened.length
    await tapDone('en')
    assert.equal(opened.length, n, String(to))
    assert.equal(JSON.parse(store.get('/__zs/ops.json')).length, 1, String(to))
  }
})
