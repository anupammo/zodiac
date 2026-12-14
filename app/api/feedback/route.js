import { NextResponse } from 'next/server'
import { limited } from '@/lib/ratelimit'
import { feedbackConfigured, parseFeedback, saveFeedback } from '@/lib/feedback/server'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function POST(request) {
  if (!feedbackConfigured()) return NextResponse.json({ error: 'not configured' }, { status: 503 })
  const over = await limited(request, 'feedback'); if (over) return over
  let body
  try { const text = await request.text(); if (text.length > 8192) throw new Error(); body = JSON.parse(text) } catch { return NextResponse.json({ error: 'bad request' }, { status: 400 }) }
  // Honeypot hits get a quiet "ok" so bots learn nothing.
  if (body?.website) return NextResponse.json({ ok: true }, { status: 201 })
  const f = parseFeedback(body)
  if (!f) return NextResponse.json({ error: 'bad request' }, { status: 400 })
  try { await saveFeedback(f) } catch (e) { console.error('feedback save failed', e.message); return NextResponse.json({ error: 'try later' }, { status: 500 }) }
  return NextResponse.json({ ok: true }, { status: 201 })
}
