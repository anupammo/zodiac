'use client'
// Background two-way sync for family sharing: on open, when the app comes back
// to the foreground, every minute while visible, and a few seconds after edits.
import { useEffect, useRef } from 'react'
import { useWellness } from '@/lib/wellness/store'
import { syncNow, hasLocalChanges } from '@/lib/wellness/familyClient'

export default function FamilySync() {
  const state = useWellness()
  const inFamily = Boolean(state?.family)
  const timer = useRef(null)

  useEffect(() => {
    if (!inFamily) return
    syncNow()
    const onVisible = () => { if (document.visibilityState === 'visible') syncNow() }
    document.addEventListener('visibilitychange', onVisible)
    window.addEventListener('online', onVisible)
    const every = setInterval(() => { if (document.visibilityState === 'visible') syncNow() }, 60_000)
    return () => {
      document.removeEventListener('visibilitychange', onVisible)
      window.removeEventListener('online', onVisible)
      clearInterval(every)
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
