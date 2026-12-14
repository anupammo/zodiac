import { NextResponse } from 'next/server'
import { limited } from '@/lib/ratelimit'
import { growthConfigured, joinDates } from '@/lib/growth/server'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

// How many friends joined through this invite code (and on which days).
export async function GET(request, { params }) {
  const { code } = await params
  // Without a database (local preview) there are simply no joins yet.
  if (!growthConfigured()) return NextResponse.json({ joins: 0, dates: [] }, { headers: { 'cache-control': 'no-store' } })
  const over = await limited(request, 'ref'); if (over) return over
  const dates = await joinDates(code)
  if (!dates) return NextResponse.json({ error: 'bad request' }, { status: 400 })
  return NextResponse.json({ joins: dates.length, dates }, { headers: { 'cache-control': 'no-store' } })
}
