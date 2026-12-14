import { NextResponse } from 'next/server'
import { limited } from '@/lib/ratelimit'
import { pushConfigured, setPause } from '@/lib/push/server'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const MAX_PAUSE_MS = 8 * 24 * 60 * 60 * 1000

// Pause all reminders for this browser until a time (at most 8 days ahead), or resume with until: null.
export async function POST(request) {
  if (!pushConfigured()) return NextResponse.json({ error: 'push not configured' }, { status: 503 })
  const over = await limited(request, 'push'); if (over) return over
  let body
  try { const text = await request.text(); if (text.length > 2048) throw new Error(); body = JSON.parse(text) } catch { return NextResponse.json({ error: 'bad request' }, { status: 400 }) }
  if (typeof body?.endpoint !== 'string' || !body.endpoint.startsWith('https://')) return NextResponse.json({ error: 'bad request' }, { status: 400 })
  let until = null
  if (body.until != null) {
    until = new Date(body.until)
    const ms = until.getTime() - Date.now()
    if (Number.isNaN(ms) || ms <= 0 || ms > MAX_PAUSE_MS) return NextResponse.json({ error: 'invalid time' }, { status: 400 })
  }
  const found = await setPause(body.endpoint, until)
  if (!found) return NextResponse.json({ error: 'unknown subscription' }, { status: 404 })
  return NextResponse.json({ ok: true, until: until?.toISOString() || null })
}
