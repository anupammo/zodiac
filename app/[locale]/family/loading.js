import Skeleton from '@/components/Skeleton'

// Shown while the route loads on a client-side navigation: the same placeholder the screen uses.
export default function Loading() {
  return <div className="app-shell"><div className="container" style={{ maxWidth: 1100 }}><Skeleton variant="family" /></div></div>
}
