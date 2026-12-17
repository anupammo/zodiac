import { NextResponse } from 'next/server'
import { limited } from '@/lib/ratelimit'
import { vaultConfigured, validId, validBox, getVault, putVault, deleteVault, MAX_CT } from '@/lib/family/vault'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
const noStore = { 'cache-control': 'no-store' }
const json = (body, status = 200) => NextResponse.json(body, { status, headers: noStore })

const TOO_LARGE = 'too large'
async function readBody(request) {
  const text = await request.text()
  if (text.length > MAX_CT + 2000) throw new Error(TOO_LARGE)
  return JSON.parse(text)
}

// Read the encrypted family vault. ?v=<version> returns 204 if unchanged.
export async function GET(request, { params }) {
  const { id } = await params
  if (!vaultConfigured()) return json({ error: 'not configured' }, 503)
  const over = await limited(request, 'family'); if (over) return over
  if (!validId(id)) return json({ error: 'bad id' }, 400)
  const vault = await getVault(id)
  if (!vault) return json({ error: 'not found' }, 404)
  const v = Number(new URL(request.url).searchParams.get('v'))
  if (v === vault.version) return new NextResponse(null, { status: 204, headers: noStore })
  return json(vault)
}

// Write a new encrypted version (optimistic concurrency on baseVersion).
export async function PUT(request, { params }) {
  const { id } = await params
  if (!vaultConfigured()) return json({ error: 'not configured' }, 503)
  const over = await limited(request, 'family'); if (over) return over
  if (!validId(id)) return json({ error: 'bad id' }, 400)
  let b
  try { b = await readBody(request) } catch (e) { return e.message === TOO_LARGE ? json({ error: TOO_LARGE }, 413) : json({ error: 'bad request' }, 400) }
  // The app shows "too large to back up in full" for 413 (lib/wellness/sync.js syncError).
  if (typeof b?.ct === 'string' && b.ct.length > MAX_CT) return json({ error: TOO_LARGE }, 413)
  if (typeof b?.writeToken !== 'string' || b.writeToken.length < 40 || b.writeToken.length > 64 ||
      !Number.isInteger(b.baseVersion) || b.baseVersion < 0 || !validBox(b)) {
    return json({ error: 'bad request' }, 400)
  }
  const r = await putVault(id, b)
  if (r.status === 200) return json({ version: r.version })
  if (r.status === 409) return json({ error: 'conflict', current: r.current }, 409)
  return json({ error: 'forbidden' }, 403)
}

// Delete the shared copy for everyone (requires the write token).
export async function DELETE(request, { params }) {
  const { id } = await params
  if (!vaultConfigured()) return json({ error: 'not configured' }, 503)
  const over = await limited(request, 'family'); if (over) return over
  if (!validId(id)) return json({ error: 'bad id' }, 400)
  let b
  try { b = await readBody(request) } catch { return json({ error: 'bad request' }, 400) }
  if (typeof b.writeToken !== 'string') return json({ error: 'bad request' }, 400)
  return json({ deleted: await deleteVault(id, b.writeToken) })
}
