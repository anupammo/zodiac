import { limited } from '@/lib/ratelimit'
import { currentUser, sameOrigin, json } from '@/lib/auth/session'
import { bumpTokenVersion } from '@/lib/account/server'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

// Ends every session of this account (this device signs out too).
export async function POST(request) {
  if (!sameOrigin(request)) return json({ error: 'forbidden' }, 403)
  const over = await limited(request, 'account'); if (over) return over
  const user = await currentUser(request)
  if (!user) return json({ error: 'not signed in' }, 401)
  await bumpTokenVersion(user.id)
  return json({ ok: true })
}
