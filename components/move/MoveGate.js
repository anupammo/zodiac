'use client'
// On an old address only, loads the "We've moved" card (docs/MOVE.md). On the canonical
// address this is one host check after hydration and nothing else is downloaded.
import { useEffect, useState } from 'react'
import { isCanonicalHost } from '@/lib/move/host'

export default function MoveGate() {
  const [Card, setCard] = useState(null)
  useEffect(() => {
    if (isCanonicalHost(window.location.host)) return
    import('./MoveCard').then((m) => setCard(() => m.default)).catch(() => {})
  }, [])
  return Card ? <Card /> : null
}
