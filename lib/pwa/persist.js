// Family profiles and ritual logs live only on this device (localStorage and the
// zs-app cache). Ask the browser to keep them under storage pressure: once the
// person has saved something, or has installed the app. Chromium and Safari decide
// quietly (engaged or installed sites); Firefox shows a permission prompt, so there it
// only runs after something the person did (a first save, the Keep it safe button).
let asked = false

/** True where asking shows no prompt: everywhere but Firefox (Gecko), or once already granted. */
export async function persistIsSilent() {
  if (typeof navigator === 'undefined') return false
  if (!/\bFirefox\//.test(navigator.userAgent || '')) return true
  try {
    const st = await navigator.permissions?.query({ name: 'persistent-storage' })
    return st?.state === 'granted'
  } catch { return false }
}

export async function storageState() {
  const s = typeof navigator !== 'undefined' ? navigator.storage : null
  if (!s?.persisted) return null
  try {
    const [persisted, est] = await Promise.all([s.persisted(), s.estimate ? s.estimate() : Promise.resolve(null)])
    return { persisted, usage: est?.usage ?? null }
  } catch { return null }
}

/** Requests persistent storage once per page load. Resolves true when granted. */
export async function askPersist({ force = false } = {}) {
  const s = typeof navigator !== 'undefined' ? navigator.storage : null
  if (!s?.persist || (asked && !force)) return false
  asked = true
  try {
    if (await s.persisted()) return true
    return await s.persist()
  } catch { return false }
}
