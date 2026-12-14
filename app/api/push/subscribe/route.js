import { NextResponse } from 'next/server'
import { limited } from '@/lib/ratelimit'
import { pushConfigured, parseSubscriptionRequest, saveSubscription, deleteSubscription } from '@/lib/push/server'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const MAX_BODY = 4096
async function readJson(request) {
  const text = await request.text()
  if (text.length > MAX_BODY) throw new Error('too large')
  return JSON.parse(text)
}

// Turn on notifications or update reminder times for this browser.
export async function POST(request) {
  if (!pushConfigured()) return NextResponse.json({ error: 'push not configured' }, { status: 503 })
  const over = await limited(request, 'push'); if (over) return over
  let body
  try { body = await readJson(request) } catch { return NextResponse.json({ error: 'bad request' }, { status: 400 }) }
  const { value, error } = parseSubscriptionRequest(body)
  if (error) return NextResponse.json({ error }, { status: 400 })
  const saved = await saveSubscription(value)
  return NextResponse.json({ ok: true, reminders: saved.reminders })
}

// Turn off notifications: deletes everything stored for this browser.
export async function DELETE(request) {
  if (!pushConfigured()) return NextResponse.json({ error: 'push not configured' }, { status: 503 })
  const over = await limited(request, 'push'); if (over) return over
  let body
  try { body = await readJson(request) } catch { return NextResponse.json({ error: 'bad request' }, { status: 400 }) }
  if (typeof body?.endpoint !== 'string') return NextResponse.json({ error: 'bad request' }, { status: 400 })
  const deleted = await deleteSubscription(body.endpoint)
  return NextResponse.json({ ok: true, deleted })
}
