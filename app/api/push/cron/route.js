import { NextResponse } from 'next/server'
import { pushConfigured, sendDue, authorizedCron, pushDb } from '@/lib/push/server'
import { runGate, nextStore, earliestDue } from '@/lib/push/wake'
import { monthlyRetention, retentionStore, BUDGET_MS } from '@/lib/account/monthly'
import { retentionConfig, pickSender, runRetention, retentionDbConfigured } from '@/lib/account/retention'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
export const maxDuration = 60

// Called every 5 minutes by the Neon scheduled trigger (see docs/PUSH.md).
// The sleep gate (lib/push/wake.js) answers a tick with nothing due from the Data Cache alone,
// without a database query, so the database can suspend between reminders.
// ?force=1 runs the sender whatever the gate says (and drops the gate's cached state).
// A tick that queried the database anyway (root read or sender run) also gives the monthly account
// retention job its chance (lib/account/monthly.js), after the sender and time-boxed; it never
// fails the tick.
async function handle(request) {
  const started = Date.now()
  if (!authorizedCron(request)) return NextResponse.json({ error: 'unauthorized' }, { status: 401 })
  if (!pushConfigured()) return NextResponse.json({ error: 'push not configured' }, { status: 503 })
  const force = new URL(request.url).searchParams.get('force') === '1'
  let queried = false
  const r = await runGate({
    store: nextStore(),
    force,
    lookup: () => { queried = true; return earliestDue(pushDb()) },
    tick: (grace) => { queried = true; return sendDue(null, { grace }) },
  })
  const retention = queried ? await retentionTick(started) : undefined
  const nextAt = r.state?.at ?? null
  if (!r.ran) {
    return NextResponse.json({ ok: true, asleep: true, ...(retention && { retention }), nextAt, checkedAt: r.state?.computedAt ?? null, hops: r.hops })
  }
  console.log('push cron', r.reason, JSON.stringify(r.stats))
  return NextResponse.json({ ok: true, ran: r.reason, ...(retention && { retention }), ...r.stats, nextAt, hops: r.hops })
}

/** The monthly job's status for this tick (undefined when there is nothing to say). Never throws. */
async function retentionTick(started) {
  try {
    if (!retentionDbConfigured()) return undefined
    const left = maxDuration * 1000 - 5000 - (Date.now() - started)
    const res = await monthlyRetention({
      store: retentionStore(),
      budgetMs: Math.min(BUDGET_MS, left),
      run: () => runRetention({ config: retentionConfig(process.env, {}), sender: pickSender() }),
    })
    return res.status === 'not-yet' ? undefined : res.status
  } catch (e) {
    console.error('account retention failed', e?.message)
    return 'failed'
  }
}
export const POST = handle
export const GET = handle
