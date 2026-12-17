import { limited } from '@/lib/ratelimit'
import { currentUser, noStore } from '@/lib/auth/session'
import { getData } from '@/lib/account/server'
import { NextResponse } from 'next/server'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

// Download everything stored for the account, as JSON.
export async function GET(request) {
  const over = await limited(request, 'account'); if (over) return over
  const user = await currentUser(request)
  if (!user) return NextResponse.json({ error: 'not signed in' }, { status: 401, headers: noStore })
  const d = await getData(user.id)
  const body = JSON.stringify({ exportedAt: new Date().toISOString(), account: { email: user.email, name: user.name, image: user.image, createdAt: user.createdAt }, data: d?.data || null, version: d?.version || 0, updatedAt: d?.updatedAt || null }, null, 2)
  return new NextResponse(body, { headers: { ...noStore, 'content-type': 'application/json; charset=utf-8', 'content-disposition': 'attachment; filename="zodiacsign-account.json"' } })
}
