'use client'
// Counts script errors so we hear about breakage before people report it.
// Sends only the error's type and the first path segment (e.g. "typeerror-today")
// through the anonymous usage counts in lib/analytics.js: never message text,
// stack traces or data. Half of sessions report (multiply counts by 2), at most
// 5 errors per session, and nothing when usage counts are switched off.
import { Component, useEffect } from 'react'
import { track } from '@/lib/analytics'
import { reloadForChunkError } from '@/lib/pwa/chunkReload'

const SAMPLE = 0.5
const CAP = 5
const KEY = 'zs-err'

/** Type of the error and the first path segment, e.g. "typeerror-today". No message text. */
export function errorBucket(error, pathname) {
  const route = (pathname || '/').split('/').filter(Boolean).find((s) => !['hi', 'bn'].includes(s)) || 'home'
  const name = typeof error?.name === 'string' && error.name ? error.name : 'error'
  return `${name}-${route}`.toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 24)
}

let budget = null
function allowed() {
  if (budget === null) {
    try {
      const saved = window.sessionStorage.getItem(KEY)
      budget = saved === null ? (Math.random() < SAMPLE ? CAP : 0) : Number(saved) || 0
    } catch { budget = Math.random() < SAMPLE ? CAP : 0 }
  }
  if (budget <= 0) return false
  budget -= 1
  try { window.sessionStorage.setItem(KEY, String(budget)) } catch { /* storage blocked */ }
  return true
}

/** Count one client error (sampled per session, capped). Used by this listener and app/[locale]/error.js. */
export function reportClientError(error, pathname = typeof window === 'undefined' ? '/' : window.location.pathname) {
  if (typeof window === 'undefined' || !allowed()) return
  track('client_error', errorBucket(error, pathname))
}

export default function ErrorReporter() {
  useEffect(() => {
    const onError = (e) => {
      // Ignore browser extensions and other origins' scripts, and the harmless ResizeObserver notice.
      if (e.filename && !e.filename.startsWith(window.location.origin)) return
      if (/ResizeObserver loop|Transition was (aborted|skipped)/i.test(e.message || '')) return
      if (reloadForChunkError(e.error)) return
      reportClientError(e.error || { name: 'error' })
    }
    const onRejection = (e) => {
      const r = e.reason
      // A page-load fade the browser skipped (ViewTransitionGuard handles most): not a breakage.
      if (/transition was (aborted|skipped)/i.test(r?.message || '')) return
      // A lazy import (next/dynamic, import()) asked for a script an older build had: reload once.
      if (reloadForChunkError(r)) return
      reportClientError(r && typeof r === 'object' ? r : { name: 'rejection' })
    }
    window.addEventListener('error', onError)
    window.addEventListener('unhandledrejection', onRejection)
    return () => {
      window.removeEventListener('error', onError)
      window.removeEventListener('unhandledrejection', onRejection)
    }
  }, [])
  return null
}

/**
 * Wraps background helpers in the layout (sync, status, install banner). If one of them throws,
 * it renders nothing and is counted, instead of replacing the whole app with the error screen.
 */
export class Quiet extends Component {
  constructor(props) { super(props); this.state = { failed: false } }
  static getDerivedStateFromError() { return { failed: true } }
  componentDidCatch(error) { reportClientError(error) }
  render() { return this.state.failed ? null : this.props.children }
}
