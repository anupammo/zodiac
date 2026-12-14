import { NextResponse } from 'next/server'
import { neon } from '@neondatabase/serverless'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

// For uptime monitors (UptimeRobot, Better Stack, Vercel checks): 200 when the
// site and database answer, 503 otherwise. No personal data.
export async function GET() {
  const started = Date.now()
  let db = 'off'
  if (process.env.DATABASE_URL) {
    try { await neon(process.env.DATABASE_URL)`SELECT 1`; db = 'ok' } catch { db = 'down' }
  }
  const body = {
    ok: db !== 'down',
    db,
    push: Boolean(process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY),
    version: (process.env.VERCEL_GIT_COMMIT_SHA || 'dev').slice(0, 7),
    ms: Date.now() - started,
  }
  return NextResponse.json(body, { status: body.ok ? 200 : 503, headers: { 'cache-control': 'no-store' } })
}
