'use client'
// A launch from the home-screen icon, a shortcut or a captured link while the app is
// already open (manifest launch_handler: focus-existing) focuses that window and hands
// the address here. Go there, unless the person has typed something on this screen
// (birth details, a family profile): then the window just comes to the front, as it was.
import { useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { hasTyped } from '@/lib/pwa/activity'

// The launch that opened this window is delivered too, right after it loads: it is this page.
const OWN_LAUNCH_MS = 10 * 1000

export default function LaunchHandler() {
  const router = useRouter()
  useEffect(() => {
    const lq = typeof window !== 'undefined' ? window.launchQueue : null
    if (!lq?.setConsumer) return
    let first = true
    lq.setConsumer((params) => {
      const own = first && performance.now() < OWN_LAUNCH_MS
      first = false
      if (own || !params?.targetURL) return
      let u
      try { u = new URL(params.targetURL) } catch { return }
      if (u.origin !== window.location.origin) return
      if (u.pathname === window.location.pathname && u.search === window.location.search) return
      if (hasTyped()) return
      router.push(`${u.pathname}${u.search}${u.hash}`)
    })
  }, [router])
  return null
}
