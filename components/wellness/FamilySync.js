'use client'
// Background two-way sync for family sharing: on open, when the app comes back
// to the foreground, every 3 minutes while visible (backing off after failures,
// see nextSyncDelay in lib/wellness/familyClient.js), and a few seconds after edits.
import { useEffect, useRef } from 'react'
import { useWellness } from '@/lib/wellness/store'
import { syncNow, hasLocalChanges, nextSyncDelay } from '@/lib/wellness/familyClient'

export default function FamilySync() {
  const state = useWellness()
  const inFamily = Boolean(state?.family)
  const timer = useRef(null)

  useEffect(() => {
    if (!inFamily) return
    let next = null
    let stopped = false
    const schedule = () => {
      clearTimeout(next)
      if (!stopped) next = setTimeout(tick, nextSyncDelay())
    }
    const tick = () => {
      if (document.visibilityState !== 'visible') { schedule(); return }
      syncNow().finally(schedule)
    }
    syncNow().finally(schedule)
    const onVisible = () => { if (document.visibilityState === 'visible') syncNow() }
    // Back online: the earlier failures were probably the network, so try now.
    const onOnline = () => { syncNow({ force: true }) }
    document.addEventListener('visibilitychange', onVisible)
    window.addEventListener('online', onOnline)
    return () => {
      stopped = true
      clearTimeout(next)
      document.removeEventListener('visibilitychange', onVisible)
      window.removeEventListener('online', onOnline)
    }
  }, [inFamily])

  // Push local edits shortly after they happen.
  useEffect(() => {
    if (!inFamily || !hasLocalChanges()) return
    clearTimeout(timer.current)
    timer.current = setTimeout(() => syncNow(), 2500)
    return () => clearTimeout(timer.current)
  }, [state, inFamily])

  return null
}
