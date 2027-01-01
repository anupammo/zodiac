'use client'
// Background sync with the signed-in account: after sign-in, on open, when the
// app comes back to the foreground, every 2 minutes while visible and in use, and a few
// seconds after edits. Does nothing (no requests) for guests.
// "In use": a key, pointer or touch in the last 5 minutes. A tab left open and untouched stops
// polling (each poll is a database query, and the free database suspends only after 5 idle
// minutes); the next input syncs at once and starts the 2-minute poll again.
import { useEffect, useRef, useSyncExternalStore } from 'react'
import { useWellness } from '@/lib/wellness/store'
import { accountsEnabled, accountStore, refresh, syncNow, hasLocalChanges, dropApiCache } from '@/lib/account/client'

const IDLE_MS = 5 * 60_000
const INPUT_EVENTS = ['pointerdown', 'keydown', 'touchstart', 'wheel']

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
    let lastInput = Date.now()
    let idle = false
    const onVisible = () => { if (document.visibilityState === 'visible') { lastInput = Date.now(); idle = false; syncNow() } }
    const poll = () => {
      if (document.visibilityState !== 'visible') return
      if (Date.now() - lastInput > IDLE_MS) { idle = true; return }
      syncNow()
    }
    const onInput = () => {
      lastInput = Date.now()
      if (idle) { idle = false; poll() } // back after a pause: catch up at once
    }
    document.addEventListener('visibilitychange', onVisible)
    window.addEventListener('online', onVisible)
    for (const e of INPUT_EVENTS) window.addEventListener(e, onInput, { passive: true })
    const every = setInterval(poll, 120_000)
    return () => {
      document.removeEventListener('visibilitychange', onVisible)
      window.removeEventListener('online', onVisible)
      for (const e of INPUT_EVENTS) window.removeEventListener(e, onInput)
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
