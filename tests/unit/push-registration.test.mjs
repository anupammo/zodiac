// lib/push/device.js pushRegistration / pushSubscription: no service workers, blocked
// service workers (getRegistration rejects or finds nothing and .ready never settles), and
// the normal case. Used by the Today reminder buttons (components/wellness/TodayView.js).
// Run: npm test
import { test, mock } from 'node:test'
import assert from 'node:assert/strict'
import { pushRegistration, pushSubscription, currentSubscription, READY_WAIT_MS } from '../../lib/push/device.js'

const setNavigator = (value) => Object.defineProperty(globalThis, 'navigator', { value, configurable: true, writable: true })
const never = new Promise(() => {})

test('no service worker container → null, nothing throws', async () => {
  setNavigator({})
  assert.equal(await pushRegistration(), null)
  assert.equal(await pushSubscription(), null)
  assert.equal(await currentSubscription(), null)
})

test('getRegistration rejects (blocked) and .ready never settles → null after the bounded wait', async () => {
  mock.timers.enable({ apis: ['setTimeout'] })
  try {
    setNavigator({ serviceWorker: { getRegistration: async () => { throw new DOMException('blocked', 'SecurityError') }, ready: never } })
    const pending = pushSubscription()
    await new Promise((r) => setImmediate(r))
    mock.timers.tick(READY_WAIT_MS)
    assert.equal(await pending, null)
  } finally { mock.timers.reset() }
})

test('nothing registered yet: waits for .ready', async () => {
  const sub = { endpoint: 'https://push.example/1' }
  const reg = { pushManager: { getSubscription: async () => sub } }
  setNavigator({ serviceWorker: { getRegistration: async () => undefined, ready: Promise.resolve(reg) } })
  assert.equal(await pushRegistration(), reg)
  assert.equal(await pushSubscription(), sub)
})

test('a registration without a subscription, or without pushManager → null', async () => {
  setNavigator({ serviceWorker: { getRegistration: async () => ({ pushManager: { getSubscription: async () => null } }), ready: never } })
  assert.equal(await pushSubscription(), null)
  setNavigator({ serviceWorker: { getRegistration: async () => ({}), ready: never } })
  assert.equal(await pushSubscription(), null)
})

test('a push service error still throws from pushSubscription (the button reports it); currentSubscription reads null', async () => {
  setNavigator({ serviceWorker: { getRegistration: async () => ({ pushManager: { getSubscription: async () => { throw new Error('push service') } } }), ready: never } })
  await assert.rejects(pushSubscription(), /push service/)
  assert.equal(await currentSubscription(), null)
})
