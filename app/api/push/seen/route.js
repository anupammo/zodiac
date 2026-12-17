import { NextResponse } from 'next/server'
import { limited } from '@/lib/ratelimit'
import { sameOrigin } from '@/lib/auth/session'
import { pushConfigured, readSmallJson, validEndpoint, markSeen } from '@/lib/push/server'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

// The app is open on this device (sent at most once an hour). Resets the
// "not opened" count so reminders go back to normal; stores only the time.
// Accepts fetch or navigator.sendBeacon (text/plain JSON): { endpoint }.
export async function POST(request) {
  if (!sameOrigin(request)) return NextResponse.json({ error: 'forbidden' }, { status: 403 })
  if (!pushConfigured()) return new NextResponse(null, { status: 204 })
  const over = await limited(request, 'pushping'); if (over) return over
  const body = await readSmallJson(request)
  if (!validEndpoint(body?.endpoint)) return NextResponse.json({ error: 'bad request' }, { status: 400 })
  try { await markSeen(body.endpoint) } catch (e) { console.error('push seen failed', e.message) }
  return new NextResponse(null, { status: 204 })
}
