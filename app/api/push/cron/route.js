import { NextResponse } from 'next/server'
import { pushConfigured, sendDue, authorizedCron } from '@/lib/push/server'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
export const maxDuration = 60

// Called every 5 minutes by the Neon scheduled trigger (see docs/PUSH.md).
async function handle(request) {
  if (!authorizedCron(request)) return NextResponse.json({ error: 'unauthorized' }, { status: 401 })
  if (!pushConfigured()) return NextResponse.json({ error: 'push not configured' }, { status: 503 })
  const stats = await sendDue()
  console.log('push cron', JSON.stringify(stats))
  return NextResponse.json({ ok: true, ...stats })
}
export const POST = handle
export const GET = handle
