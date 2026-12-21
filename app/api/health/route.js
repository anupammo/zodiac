import { NextResponse } from 'next/server'
import { neon } from '@neondatabase/serverless'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

// The database answer is reused for 30 seconds per server instance, so frequent
// polling doesn't keep waking the autosuspending database.
const PROBE_MS = 30_000
let probe = { at: 0, db: 'off' }

async function dbState() {
  if (!process.env.DATABASE_URL) return 'off'
  if (Date.now() - probe.at < PROBE_MS) return probe.db
  let db
  try { await neon(process.env.DATABASE_URL)`SELECT 1`; db = 'ok' } catch { db = 'down' }
  probe = { at: Date.now(), db }
  return db
}

// For uptime monitors (UptimeRobot, Better Stack, Vercel checks): 200 when the
// site and database answer, 503 otherwise. No personal data.
export async function GET() {
  const started = Date.now()
  const db = await dbState()
  const body = {
    ok: db !== 'down',
    db,
    push: Boolean(process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY),
    // Same string the About and Account screens show: "<package version>+<short commit>".
    version: process.env.NEXT_PUBLIC_APP_VERSION || 'dev',
    commit: (process.env.VERCEL_GIT_COMMIT_SHA || 'dev').slice(0, 7),
    built: process.env.NEXT_PUBLIC_BUILD_TIME || null,
    ms: Date.now() - started,
  }
  return NextResponse.json(body, { status: body.ok ? 200 : 503, headers: { 'cache-control': 'no-store' } })
}
