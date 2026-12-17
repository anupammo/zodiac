import { limited } from '@/lib/ratelimit'
import { currentUser, sameOrigin, json } from '@/lib/auth/session'
import { accountsConfigured, deleteUser, getData, touchUser } from '@/lib/account/server'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

// Who is signed in (or null), and the version of their synced data.
export async function GET(request) {
  if (!accountsConfigured()) return json({ enabled: false, user: null })
  const over = await limited(request, 'account'); if (over) return over
  const user = await currentUser(request)
  if (!user) return json({ enabled: true, user: null })
  touchUser(user.id).catch(() => {})
  const d = await getData(user.id)
  return json({ enabled: true, user: { id: user.id, name: user.name, email: user.email, image: user.image, createdAt: user.createdAt }, version: d?.version || 0, updatedAt: d?.updatedAt || null })
}

// Delete the account and everything stored with it.
export async function DELETE(request) {
  if (!sameOrigin(request)) return json({ error: 'forbidden' }, 403)
  const over = await limited(request, 'account'); if (over) return over
  const user = await currentUser(request)
  if (!user) return json({ error: 'not signed in' }, 401)
  await deleteUser(user.id)
  return json({ ok: true })
}
