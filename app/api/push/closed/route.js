import { NextResponse } from 'next/server'
import { limited } from '@/lib/ratelimit'
import { sameOrigin } from '@/lib/auth/session'
import { pushConfigured, readSmallJson, pushKindValid, localeOr, recordClose } from '@/lib/push/server'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

// A notification was dismissed without a tap (service worker). Counter only: { kind, locale?, v? }.
export async function POST(request) {
  if (!sameOrigin(request)) return NextResponse.json({ error: 'forbidden' }, { status: 403 })
  if (!pushConfigured()) return new NextResponse(null, { status: 204 })
  const over = await limited(request, 'pushping'); if (over) return over
  const body = await readSmallJson(request)
  if (!pushKindValid(body?.kind)) return NextResponse.json({ error: 'bad request' }, { status: 400 })
  try { await recordClose(body.kind, localeOr(body.locale), Date.now(), body.v === 'sign' ? 'sign' : null) } catch (e) { console.error('push closed failed', e.message) }
  return new NextResponse(null, { status: 204 })
}
