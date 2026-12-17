import { limited } from '@/lib/ratelimit'
import { currentUser, sameOrigin, json, noStore } from '@/lib/auth/session'
import { getData, putData, MAX_BYTES } from '@/lib/account/server'
import { validateMember } from '@/lib/wellness/sync'
import { NextResponse } from 'next/server'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

// Same member shape the app checks before it renders or merges (lib/wellness/sync.js).
const validShared = (d) => d && typeof d === 'object' && Array.isArray(d.members) && d.members.length <= 8 &&
  d.members.every(validateMember) &&
  ['logs', 'plans', 'pastPlans', 'deleted'].every((k) => d[k] === undefined || (d[k] !== null && typeof d[k] === 'object' && !Array.isArray(d[k])))

// The account's synced data. ?v=<version> returns 204 if unchanged.
export async function GET(request) {
  const over = await limited(request, 'account'); if (over) return over
  const user = await currentUser(request)
  if (!user) return json({ error: 'not signed in' }, 401)
  const cur = await getData(user.id)
  if (!cur) return json({ error: 'not found' }, 404)
  const v = Number(new URL(request.url).searchParams.get('v'))
  if (v === cur.version) return new NextResponse(null, { status: 204, headers: noStore })
  return json(cur)
}

// Save a new version (optimistic concurrency on baseVersion; 409 returns the current copy to merge).
export async function PUT(request) {
  if (!sameOrigin(request)) return json({ error: 'forbidden' }, 403)
  const over = await limited(request, 'account'); if (over) return over
  const user = await currentUser(request)
  if (!user) return json({ error: 'not signed in' }, 401)
  const text = await request.text()
  if (text.length > MAX_BYTES + 1000) return json({ error: 'too large' }, 413)
  let b
  try { b = JSON.parse(text) } catch { return json({ error: 'bad request' }, 400) }
  if (!Number.isInteger(b?.baseVersion) || b.baseVersion < 0 || !validShared(b.data)) return json({ error: 'bad request' }, 400)
  const r = await putData(user.id, { baseVersion: b.baseVersion, data: b.data })
  if (r.status === 200) return json({ version: r.version })
  if (r.status === 409) return json({ current: r.current }, 409)
  return json({ error: 'too large' }, r.status)
}
