'use client'
// Background sync with the signed-in account: after sign-in, on open, when the
// app comes back to the foreground, every 2 minutes while visible, and a few
// seconds after edits. Does nothing (no requests) for guests.
import { useEffect, useRef, useSyncExternalStore } from 'react'
import { useWellness } from '@/lib/wellness/store'
import { accountsEnabled, accountStore, refresh, syncNow, hasLocalChanges, dropApiCache } from '@/lib/account/client'

export default function AccountSync() {
  const state = useWellness()
  const { meta } = useSyncExternalStore(accountStore.subscribe, accountStore.get, accountStore.server)
  const on = Boolean(meta.user)
  const timer = useRef(null)

  // Coming back from Google, or a returning signed-in user: confirm the session, then sync.
  useEffect(() => {
    dropApiCache() // older installs cached /api/* responses; this build never stores them
    if (!accountsEnabled) return
    const url = new URL(window.location.href)
    const back = url.searchParams.has('signedin')
    if (back) { url.searchParams.delete('signedin'); window.history.replaceState(null, '', url.pathname + url.search + url.hash) }
    if (back || meta.user) refresh().then((u) => u && syncNow()).catch(() => {})
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!on) return
    const onVisible = () => { if (document.visibilityState === 'visible') syncNow() }
    document.addEventListener('visibilitychange', onVisible)
    window.addEventListener('online', onVisible)
    const every = setInterval(onVisible, 120_000)
    return () => {
      document.removeEventListener('visibilitychange', onVisible)
      window.removeEventListener('online', onVisible)
      clearInterval(every)
    }
  }, [on])

  useEffect(() => {
    if (!on || !hasLocalChanges()) return
    clearTimeout(timer.current)
    timer.current = setTimeout(() => syncNow(), 2500)
    return () => clearTimeout(timer.current)
  }, [state, on])

  return null
}
