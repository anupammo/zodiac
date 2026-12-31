// Reads the signed-in user from the session cookie in API routes, and checks
// it against the database (so "sign out on all devices" and deletion take effect at once).
import { getToken } from 'next-auth/jwt'
import { NextResponse } from 'next/server'
import { authOptions } from './options'
import { getUser, touchUser } from '@/lib/account/server'

export async function currentUser(request) {
  const secure = (request.headers.get('x-forwarded-proto') || new URL(request.url).protocol.replace(':', '')) === 'https'
  const token = await getToken({ req: request, secret: authOptions.secret, secureCookie: secure }).catch(() => null)
  if (!token?.uid) return null
  const user = await getUser(token.uid)
  if (!user || user.tokenVersion !== token.tv) return null
  // Any signed-in request counts as activity (written at most once a day).
  touchUser(user.id).catch(() => {})
  return user
}

/** Blocks cross-site writes: the request must come from our own origin. */
export function sameOrigin(request) {
  const origin = request.headers.get('origin')
  if (!origin) return true // same-origin fetches from older browsers may omit it; cookies are SameSite=Lax anyway
  try {
    const host = request.headers.get('x-forwarded-host') || request.headers.get('host')
    return new URL(origin).host === host
  } catch { return false }
}

export const noStore = { 'cache-control': 'no-store, private' }
export const json = (body, status = 200) => NextResponse.json(body, { status, headers: noStore })
