'use client'
// Runs on every page: counts the visit (if allowed), records arrivals through
// invite links and refreshes this device's invite count.
import { useEffect } from 'react'
import { trackVisit, track } from '@/lib/analytics'
import { captureRef, refreshJoins } from '@/lib/wellness/referral'

export default function Growth() {
  useEffect(() => {
    trackVisit()
    captureRef().finally(() => refreshJoins())
    const onInstall = () => track('install')
    window.addEventListener('appinstalled', onInstall)
    return () => window.removeEventListener('appinstalled', onInstall)
  }, [])
  return null
}
