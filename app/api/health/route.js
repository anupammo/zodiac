import { NextResponse } from 'next/server'
import { neon } from '@neondatabase/serverless'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

// The database is only probed when asked (?db=1): an uptime monitor polling every few minutes would
// otherwise keep the autosuspending database (Neon free plan: suspends after 5 idle minutes, 100
// compute-hours a month) awake around the clock. The answer is reused for 30 seconds per instance.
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

// For uptime monitors (UptimeRobot, Better Stack, Vercel checks): 200 when the site answers.
// With ?db=1 also checks the database (503 when it doesn't answer; `db` is then 'ok', 'down' or
// 'off'); without it `db` is 'unchecked'. No personal data.
export async function GET(request) {
  const started = Date.now()
  const deep = new URL(request.url).searchParams.get('db') === '1'
  const db = deep ? await dbState() : process.env.DATABASE_URL ? 'unchecked' : 'off'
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
