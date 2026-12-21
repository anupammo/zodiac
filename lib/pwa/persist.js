// Family profiles and ritual logs live only on this device (localStorage and the
// zs-app cache). Ask the browser to keep them under storage pressure: once the
// person has saved something, or has installed the app. Chromium decides quietly
// (engaged or installed sites); Firefox asks, so this only runs after a user action.
let asked = false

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
