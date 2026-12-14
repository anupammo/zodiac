import { NextResponse } from 'next/server'
import { limited } from '@/lib/ratelimit'
import { pushConfigured, sendTest } from '@/lib/push/server'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

// Sends one test notification to a browser that is already subscribed (max one per 20 s).
export async function POST(request) {
  if (!pushConfigured()) return NextResponse.json({ error: 'push not configured' }, { status: 503 })
  const over = await limited(request, 'push'); if (over) return over
  let body
  try { body = JSON.parse((await request.text()).slice(0, 2048)) } catch { return NextResponse.json({ error: 'bad request' }, { status: 400 }) }
  if (typeof body?.endpoint !== 'string') return NextResponse.json({ error: 'bad request' }, { status: 400 })
  const result = await sendTest(body.endpoint)
  const status = { sent: 200, 'rate-limited': 429, unknown: 404, gone: 410, failed: 502 }[result]
  return NextResponse.json({ result }, { status })
}
