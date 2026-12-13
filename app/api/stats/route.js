import { NextResponse } from 'next/server'
import { stats } from '@/lib/growth/server'
import { authorizedCron } from '@/lib/push/server'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

// Owner-only usage totals. Authorization: Bearer <CRON_SECRET>.
export async function GET(request) {
  if (!authorizedCron(request)) return NextResponse.json({ error: 'unauthorized' }, { status: 401 })
  const days = new URL(request.url).searchParams.get('days')
  return NextResponse.json(await stats(days), { headers: { 'cache-control': 'no-store' } })
}
