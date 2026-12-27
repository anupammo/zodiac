// Sign reminder actions on the device (docs/PUSH.md "Sign reminders"): move the reminder to
// another sign, or stop it. Loaded on demand (from MySignButton, ForgetAsk and the panel), so
// the sign and horoscope pages don't carry it in their first load.
import { readSignPush, writeSignPush } from './signRecord'

const WELLNESS_KEY = 'zodiacsign.wellness'

/** Whether this device has a Today profile (then Today's reminders are kept when the sign reminder stops). */
export function hasTodayProfile() {
  try { const s = JSON.parse(window.localStorage.getItem(WELLNESS_KEY) || 'null'); return Array.isArray(s?.members) && s.members.length > 0 } catch { return false }
}

export async function currentPushSub() {
  try {
    const reg = await navigator.serviceWorker?.getRegistration()
    return (await reg?.pushManager?.getSubscription()) || null
  } catch { return null }
}

const post = (path, body, method = 'POST') => fetch(path, { method, headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })

/**
 * Points the subscription at another sign (or none). 'ok' | 'gone' (no subscription any more:
 * the record is cleared) | 'error'.
 */
export async function syncSignPush(slug) {
  const rec = readSignPush()
  const sub = await currentPushSub()
  if (!sub) { writeSignPush(null); return 'gone' }
  try {
    const res = await post('/api/push/sign', { endpoint: sub.endpoint, sign: slug || null })
    if (res.status === 404) { writeSignPush(null); return 'gone' }
    if (!res.ok) return 'error'
    writeSignPush(slug ? { ...(rec || { by: 'today', time: null }), slug } : null)
    return 'ok'
  } catch { return 'error' }
}

/**
 * Stops the sign reminder. A subscription this feature created on a device without a Today
 * profile is deleted entirely ('deleted'); otherwise only the sign is removed and Today's
 * reminders stay ('cleared'). Throws on a network error (the record is kept).
 */
export async function stopSignPush() {
  const rec = readSignPush()
  const sub = await currentPushSub()
  let result = 'cleared'
  if (sub) {
    if (rec?.by !== 'today' && !hasTodayProfile()) {
      const res = await post('/api/push/subscribe', { endpoint: sub.endpoint }, 'DELETE')
      if (!res.ok) throw new Error(`delete ${res.status}`)
      await sub.unsubscribe().catch(() => {})
      result = 'deleted'
    } else {
      const res = await post('/api/push/sign', { endpoint: sub.endpoint, sign: null })
      if (!res.ok && res.status !== 404) throw new Error(`sign ${res.status}`)
    }
  }
  writeSignPush(null)
  return result
}
