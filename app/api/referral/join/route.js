import { NextResponse } from 'next/server'
import { limited } from '@/lib/ratelimit'
import { growthConfigured, recordJoin } from '@/lib/growth/server'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

// A new device arrived through a friend's invite link.
export async function POST(request) {
  if (!growthConfigured()) return NextResponse.json({ error: 'not configured' }, { status: 503 })
  const over = await limited(request, 'ref'); if (over) return over
  let body
  try { const text = await request.text(); if (text.length > 512) throw new Error(); body = JSON.parse(text) } catch { return NextResponse.json({ error: 'bad request' }, { status: 400 }) }
  const result = await recordJoin(body?.code, body?.device)
  if (result === 'invalid') return NextResponse.json({ error: 'bad request' }, { status: 400 })
  return NextResponse.json({ ok: true, counted: result === 'joined' }, { status: result === 'joined' ? 201 : 409 })
}
