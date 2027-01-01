// lib/push/device.js once service worker registration has failed (lib/pwa/workerState.js,
// set by registerWorker): no 5 s wait, pushStatus reads 'unsupported', and
// requestSubscription fails before showing the browser's permission prompt.
// A separate file from push-registration.test.mjs: the failure flag lasts for the process.
// Run: npm test
import { test } from 'node:test'
import assert from 'node:assert/strict'

process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY = 'BNzi5QOzsnuikClMTOHb'
const { pushRegistration, pushStatus, requestSubscription } = await import('../../lib/push/device.js')
const { markWorkerFailed, workerFailed } = await import('../../lib/pwa/workerState.js')

const never = new Promise(() => {})
let asked = 0
function setBrowser(serviceWorker, permission = 'default') {
  const define = (k, value) => Object.defineProperty(globalThis, k, { value, configurable: true, writable: true })
  define('navigator', { serviceWorker, userAgent: 'Mozilla/5.0 (X11; Linux x86_64)', platform: 'Linux x86_64', maxTouchPoints: 0 })
  define('Notification', { permission, requestPermission: async () => { asked++; return 'granted' } })
  define('window', { PushManager: function PushManager() {}, Notification: globalThis.Notification, matchMedia: () => ({ matches: false }) })
}

test('before any failure: nothing registered is still "off" (first visit, worker may be coming)', async () => {
  const reg = { pushManager: { getSubscription: async () => null } }
  setBrowser({ getRegistration: async () => undefined, ready: Promise.resolve(reg) })
  assert.equal(workerFailed(), false)
  assert.equal(await pushStatus(), 'off')
})

test('a failure during the wait ends it at once', async () => {
  setBrowser({ getRegistration: async () => undefined, ready: never })
  const t0 = Date.now()
  const pending = pushRegistration()
  await new Promise((r) => setImmediate(r))
  markWorkerFailed()
  assert.equal(await pending, null)
  assert.ok(Date.now() - t0 < 1000)
})

test('after a failure: no wait, "unsupported", and no permission prompt', async () => {
  setBrowser({ getRegistration: async () => undefined, ready: never })
  const t0 = Date.now()
  assert.equal(await pushRegistration(), null)
  assert.equal(await pushStatus(), 'unsupported')
  assert.ok(Date.now() - t0 < 1000)
  await assert.rejects(requestSubscription(), /no service worker registration/)
  assert.equal(asked, 0)
})

test('after a failure, an existing subscription still reads "on"', async () => {
  const reg = { pushManager: { getSubscription: async () => ({ endpoint: 'https://push.example/1' }) } }
  setBrowser({ getRegistration: async () => reg, ready: never }, 'granted')
  assert.equal(await pushRegistration(), reg)
  assert.equal(await pushStatus(), 'on')
})

test('after a failure, an older registration without a subscription is still "off" and can subscribe', async () => {
  const sub = { endpoint: 'https://push.example/2' }
  const reg = { pushManager: { getSubscription: async () => null, subscribe: async () => sub } }
  setBrowser({ getRegistration: async () => reg, ready: never })
  assert.equal(await pushStatus(), 'off')
  assert.deepEqual(await requestSubscription(), { permission: 'granted', sub })
})
