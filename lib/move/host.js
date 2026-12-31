// Which address is the real one (docs/MOVE.md). Tiny on purpose: the middleware, every page
// (components/move/MoveGate.js) and the sign-in button import it.
//
// The canonical origin is NEXT_PUBLIC_SITE_URL (lib/site.js). NEXT_PUBLIC_MOVE_CANONICAL
// overrides it for local tests that serve one build on two hostnames (old.test / new.test);
// it is unset in production. Local hosts (localhost, 127.0.0.1, [::1], *.localhost) always
// count as canonical, so `next dev`, `next start` and the smoke tests never see the move card,
// and so does every host of a Vercel preview build (previews keep their own address).
import { siteUrl } from '@/lib/site'

const origin = (u) => { try { return new URL(u).origin } catch { return '' } }
export const CANONICAL_ORIGIN = origin((process.env.NEXT_PUBLIC_MOVE_CANONICAL || '').trim()) || origin(siteUrl)
export const CANONICAL_HOST = CANONICAL_ORIGIN ? new URL(CANONICAL_ORIGIN).host : ''

const LOCAL = /^(?:localhost|127\.0\.0\.1|\[::1\]|[^:]+\.localhost)(?::\d+)?$/i

/** True for the canonical host (and for local hosts); `host` as in the Host header ("name:port"). */
const PREVIEW = process.env.NEXT_PUBLIC_VERCEL_ENV === 'preview'
export function isCanonicalHost(host) {
  if (!host || !CANONICAL_HOST || PREVIEW) return true
  const h = String(host).toLowerCase()
  return h === CANONICAL_HOST.toLowerCase() || LOCAL.test(h)
}

/** The cookie an old address keeps after its data moved (then its pages redirect, see middleware.js). */
export const MOVED_COOKIE = 'zs_moved'

/**
 * The old address, for links back to it ("Bring your profiles from the old address").
 * NEXT_PUBLIC_MOVE_LEGACY overrides it for the two-hostname tests.
 */
export const LEGACY_ORIGIN = origin((process.env.NEXT_PUBLIC_MOVE_LEGACY || '').trim()) || 'https://zodiac-ruddy.vercel.app'
