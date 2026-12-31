// Service-worker guards (lib/pwa/update.js): nothing throws where service workers are
// missing or blocked, and the update flow sees the waiting worker as before.
// Run: npm test
import { test } from 'node:test'
import assert from 'node:assert/strict'

let n = 0
const fresh = () => import(`../../lib/pwa/update.js?case=${++n}`)
const setEnv = ({ navigator, window }) => {
  Object.defineProperty(globalThis, 'navigator', { value: navigator, configurable: true, writable: true })
  globalThis.window = window
}

test('waitingWorker: no registration, no service worker container, or no controller → null', async () => {
  const { waitingWorker } = await fresh()
  setEnv({ navigator: {}, window: {} })
  assert.equal(waitingWorker(undefined), null)
  assert.equal(waitingWorker(null), null)
  assert.equal(waitingWorker({ waiting: { id: 1 } }), null) // navigator.serviceWorker missing
  setEnv({ navigator: { serviceWorker: { controller: null } }, window: {} })
  assert.equal(waitingWorker({ waiting: { id: 1 } }), null) // first install, not an update
})

test('waitingWorker: a waiting worker while an older one controls the page', async () => {
  const { waitingWorker } = await fresh()
  const w = { id: 'new' }
  setEnv({ navigator: { serviceWorker: { controller: { id: 'old' } } }, window: {} })
  assert.equal(waitingWorker({ waiting: w }), w)
  assert.equal(waitingWorker({ waiting: null }), null)
})

test('registerWorker: registers once through window.workbox', async () => {
  const { registerWorker } = await fresh()
  let calls = 0
  setEnv({ navigator: { serviceWorker: {} }, window: { workbox: { register: async () => { calls++; return { scope: '/' } } } } })
  registerWorker(); registerWorker()
  assert.equal(calls, 1)
})

test('registerWorker: a blocked registration (throws or rejects) is swallowed', async () => {
  const rejected = []
  const onRej = (e) => rejected.push(e)
  process.on('unhandledRejection', onRej)
  try {
    let mod = await fresh()
    setEnv({ navigator: { serviceWorker: {} }, window: { workbox: { register: async () => { throw new TypeError("Cannot read properties of undefined (reading 'waiting')") } } } })
    assert.doesNotThrow(() => mod.registerWorker())
    mod = await fresh()
    setEnv({ navigator: { serviceWorker: {} }, window: { workbox: { register: () => { throw new Error('sync') } } } })
    assert.doesNotThrow(() => mod.registerWorker())
    await new Promise((r) => setTimeout(r, 20))
    assert.deepEqual(rejected, [])
  } finally { process.off('unhandledRejection', onRej) }
})

test('registerWorker / getRegistration: no service workers at all is a no-op', async () => {
  const mod = await fresh()
  setEnv({ navigator: {}, window: {} })
  assert.doesNotThrow(() => mod.registerWorker())
  assert.equal(await mod.getRegistration(), null)
  setEnv({ navigator: { serviceWorker: undefined }, window: { workbox: { register: () => { throw new Error('must not run') } } } })
  assert.doesNotThrow(() => mod.registerWorker())
  assert.equal(await mod.getRegistration(), null)
  await assert.doesNotReject(mod.checkForUpdate(undefined))
})
