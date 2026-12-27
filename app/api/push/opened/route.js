import { NextResponse } from 'next/server'
import { limited } from '@/lib/ratelimit'
import { sameOrigin } from '@/lib/auth/session'
import { pushConfigured, readSmallJson, validEndpoint, pushKindValid, localeOr, recordOpen, variantOf } from '@/lib/push/server'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

// A notification was tapped (called by the service worker). Resets the device's
// "not opened" count and adds one to today's anonymous open counter for that kind.
// Body: { endpoint?, kind, locale?, v? } (v: 'sign' / 'profile' for a sign subscriber's morning: which line it showed).
export async function POST(request) {
  if (!sameOrigin(request)) return NextResponse.json({ error: 'forbidden' }, { status: 403 })
  if (!pushConfigured()) return new NextResponse(null, { status: 204 })
  const over = await limited(request, 'pushping'); if (over) return over
  const body = await readSmallJson(request)
  if (!pushKindValid(body?.kind) || (body.endpoint != null && !validEndpoint(body.endpoint))) return NextResponse.json({ error: 'bad request' }, { status: 400 })
  try { await recordOpen(body.endpoint, body.kind, localeOr(body.locale), Date.now(), variantOf(body.v)) } catch (e) { console.error('push opened failed', e.message) }
  return new NextResponse(null, { status: 204 })
}
