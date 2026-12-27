import { NextResponse } from 'next/server'
import { limited } from '@/lib/ratelimit'
import { sameOrigin } from '@/lib/auth/session'
import { pushConfigured, readSmallJson, validEndpoint, parseSign, setSign } from '@/lib/push/server'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

// Sets or clears the sun sign of this browser's existing subscription (docs/PUSH.md
// "Sign reminders"): { endpoint, sign: 'leo' | null }. Reminders and counters stay as they are.
// 404 when the subscription is unknown, so the page can subscribe again.
export async function POST(request) {
  if (!sameOrigin(request)) return NextResponse.json({ error: 'forbidden' }, { status: 403 })
  if (!pushConfigured()) return NextResponse.json({ error: 'push not configured' }, { status: 503 })
  const over = await limited(request, 'push'); if (over) return over
  const body = await readSmallJson(request, 1024)
  if (!body || !validEndpoint(body.endpoint)) return NextResponse.json({ error: 'bad request' }, { status: 400 })
  const sign = parseSign(body)
  if (sign.error || sign.value === undefined) return NextResponse.json({ error: 'invalid sign' }, { status: 400 })
  const stored = await setSign(body.endpoint, sign.value)
  if (stored === undefined) return NextResponse.json({ error: 'unknown' }, { status: 404 })
  return NextResponse.json({ ok: true, sign: stored })
}
