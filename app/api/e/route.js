import { NextResponse } from 'next/server'
import { limited } from '@/lib/ratelimit'
import { growthConfigured, parseEvents, countEvents } from '@/lib/growth/server'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

// Anonymous usage counters (see lib/analytics.js). Stores daily totals only.
export async function POST(request) {
  if (!growthConfigured()) return new NextResponse(null, { status: 204 })
  const over = await limited(request, 'count'); if (over) return over
  let body
  try { const text = await request.text(); if (text.length > 2048) throw new Error(); body = JSON.parse(text) } catch { return new NextResponse(null, { status: 400 }) }
  const parsed = parseEvents(body)
  if (!parsed) return new NextResponse(null, { status: 400 })
  try { await countEvents(parsed) } catch (e) { console.error('count failed', e.message) }
  return new NextResponse(null, { status: 204 })
}
