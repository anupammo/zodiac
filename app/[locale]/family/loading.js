'use client'
import Skeleton from '@/components/Skeleton'

// A client component on purpose: on the server, Skeleton's useTranslations would run before the
// page's setRequestLocale and read the language from the request, which makes every page in this
// folder render on each visit instead of being prerendered.
// Shown while the route loads on a client-side navigation: the same placeholder the screen uses.
export default function Loading() {
  return <div className="app-shell"><div className="container mw-1100"><Skeleton variant="family" /></div></div>
}
