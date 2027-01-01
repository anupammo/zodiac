import { NextResponse } from 'next/server'
import { pushConfigured, sendDue, authorizedCron, pushDb } from '@/lib/push/server'
import { runGate, nextStore, earliestDue } from '@/lib/push/wake'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
export const maxDuration = 60

// Called every 5 minutes by the Neon scheduled trigger (see docs/PUSH.md).
// The sleep gate (lib/push/wake.js) answers a tick with nothing due from the Data Cache alone,
// without a database query, so the database can suspend between reminders.
// ?force=1 runs the sender whatever the gate says (and drops the gate's cached state).
async function handle(request) {
  if (!authorizedCron(request)) return NextResponse.json({ error: 'unauthorized' }, { status: 401 })
  if (!pushConfigured()) return NextResponse.json({ error: 'push not configured' }, { status: 503 })
  const force = new URL(request.url).searchParams.get('force') === '1'
  const r = await runGate({
    store: nextStore(),
    force,
    lookup: () => earliestDue(pushDb()),
    tick: (grace) => sendDue(null, { grace }),
  })
  const nextAt = r.state?.at ?? null
  if (!r.ran) {
    return NextResponse.json({ ok: true, asleep: true, nextAt, checkedAt: r.state?.computedAt ?? null, hops: r.hops })
  }
  console.log('push cron', r.reason, JSON.stringify(r.stats))
  return NextResponse.json({ ok: true, ran: r.reason, ...r.stats, nextAt, hops: r.hops })
}
export const POST = handle
export const GET = handle
