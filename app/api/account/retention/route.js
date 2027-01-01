import { authorizedCron } from '@/lib/push/server'
import { retentionConfig, pickSender, runRetention, retentionDbConfigured } from '@/lib/account/retention'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
export const maxDuration = 60

// Account retention by hand (docs/ACCOUNTS.md). The monthly run is started by /api/push/cron
// (lib/account/monthly.js); this endpoint takes the same Bearer CRON_SECRET. Report-only unless
// ACCOUNT_RETENTION_MODE=enforce; ?dry=1 forces report-only for one run, ?max=N lowers this run's caps.
// A manual run does not touch the monthly markers: the monthly run still happens (harmless, see monthly.js).
async function handle(request) {
  if (!authorizedCron(request)) return Response.json({ error: 'unauthorized' }, { status: 401 })
  if (!retentionDbConfigured()) return Response.json({ error: 'accounts database not configured' }, { status: 503 })
  const q = Object.fromEntries(new URL(request.url).searchParams)
  const stats = await runRetention({ config: retentionConfig(process.env, q), sender: pickSender() })
  console.log('account retention', JSON.stringify(stats))
  return Response.json({ ok: true, ...stats }, { headers: { 'cache-control': 'no-store' } })
}
export const POST = handle
export const GET = handle
