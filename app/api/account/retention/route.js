import { authorizedCron } from '@/lib/push/server'
import { retentionConfig, pickSender, runRetention } from '@/lib/account/retention'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
export const maxDuration = 60

// Monthly account retention (docs/ACCOUNTS.md), called by a Neon scheduled trigger with the same
// Bearer CRON_SECRET as /api/push/cron. Report-only unless ACCOUNT_RETENTION_MODE=enforce;
// ?dry=1 forces report-only for one run, ?max=N lowers this run's caps.
async function handle(request) {
  if (!authorizedCron(request)) return Response.json({ error: 'unauthorized' }, { status: 401 })
  if (!process.env.DATABASE_URL || process.env.ACCOUNT_STORE === 'memory') return Response.json({ error: 'accounts database not configured' }, { status: 503 })
  const q = Object.fromEntries(new URL(request.url).searchParams)
  const stats = await runRetention({ config: retentionConfig(process.env, q), sender: pickSender(process.env) })
  console.log('account retention', JSON.stringify(stats))
  return Response.json({ ok: true, ...stats }, { headers: { 'cache-control': 'no-store' } })
}
export const POST = handle
export const GET = handle
