// Which address is the real one (docs/MOVE.md). Tiny on purpose: the middleware, every page
// (components/move/MoveGate.js) and the sign-in button import it.
//
// The canonical origin is NEXT_PUBLIC_SITE_URL (lib/site.js). NEXT_PUBLIC_MOVE_CANONICAL
// overrides it for local tests that serve one build on two hostnames (old.test / new.test);
// it is unset in production. Local hosts (localhost, 127.0.0.1, [::1], *.localhost) always
// count as canonical, so `next dev`, `next start` and the smoke tests never see the move card,
// and so does every host of a Vercel preview build (previews keep their own address). With no
// canonical origin other than the old address itself, every host counts as canonical (hostCheck).
import { siteUrl } from '@/lib/site'

const origin = (u) => { try { return new URL(u).origin } catch { return '' } }
export const CANONICAL_ORIGIN = origin((process.env.NEXT_PUBLIC_MOVE_CANONICAL || '').trim()) || origin(siteUrl)
export const CANONICAL_HOST = CANONICAL_ORIGIN ? new URL(CANONICAL_ORIGIN).host : ''

const LOCAL = /^(?:localhost|127\.0\.0\.1|\[::1\]|[^:]+\.localhost)(?::\d+)?$/i

/**
 * The old address, for links back to it ("Bring your profiles from the old address").
 * NEXT_PUBLIC_MOVE_LEGACY overrides it for the two-hostname tests.
 */
export const LEGACY_ORIGIN = origin((process.env.NEXT_PUBLIC_MOVE_LEGACY || '').trim()) || 'https://zodiac-ruddy.vercel.app'

/**
 * Builds the host check. The move is on only when the canonical origin is known and is not the
 * old address itself: with NEXT_PUBLIC_SITE_URL unset, siteUrl falls back to the old address, and
 * a check built from that would treat the new domain as the old one and send it back there.
 */
export function hostCheck({ canonical, legacy, preview = false }) {
  const host = (u) => { try { return new URL(u).host.toLowerCase() } catch { return '' } }
  const c = host(canonical)
  const active = Boolean(c) && c !== host(legacy) && !preview
  const check = (h) => {
    if (!h || !active) return true
    const x = String(h).toLowerCase()
    return x === c || LOCAL.test(x)
  }
  return { active, isCanonicalHost: check }
}

const CHECK = hostCheck({ canonical: CANONICAL_ORIGIN, legacy: LEGACY_ORIGIN, preview: process.env.NEXT_PUBLIC_VERCEL_ENV === 'preview' })
/** Whether this build moves visitors at all (see hostCheck). */
export const MOVE_ACTIVE = CHECK.active
/** True for the canonical host (and for local hosts); `host` as in the Host header ("name:port"). */
export const isCanonicalHost = CHECK.isCanonicalHost

/** The cookie an old address keeps after its data moved (then its pages redirect, see middleware.js). */
export const MOVED_COOKIE = 'zs_moved'

