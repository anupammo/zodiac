// Neon Function "pushtick": called every 5 minutes by a Neon scheduled trigger.
// It asks the website to send any reminders that are due (POST /api/push/cron).
// Config (non-secret): TARGET_URL. Secret (write-only function env): CRON_SECRET.
export default async function handler(request) {
  // Neon strips client-set X-Neon-* headers, so this proves the call came from a trigger.
  if (!request.headers.get('x-neon-trigger-invocation-id')) {
    return new Response(JSON.stringify({ error: 'not a trigger call' }), { status: 401 })
  }
  const target = process.env.TARGET_URL
  const secret = process.env.CRON_SECRET
  if (!target || !secret) {
    console.log('pushtick: not configured yet (TARGET_URL or CRON_SECRET missing)')
    return new Response(JSON.stringify({ ok: false, reason: 'not configured' }), { status: 200 })
  }
  let scheduledAt = ''
  try { scheduledAt = (await request.json())?.data?.scheduled_at || '' } catch { /* empty body */ }
  try {
    const res = await fetch(target, { method: 'POST', headers: { authorization: `Bearer ${secret}` }, signal: AbortSignal.timeout(55_000) })
    const text = (await res.text()).slice(0, 300)
    console.log(`pushtick ${scheduledAt}: ${res.status} ${text}`)
    return new Response(JSON.stringify({ ok: res.ok, status: res.status }), { status: 200 })
  } catch (e) {
    console.log(`pushtick ${scheduledAt}: error ${e.message}`)
    return new Response(JSON.stringify({ ok: false, error: e.message }), { status: 200 })
  }
}
