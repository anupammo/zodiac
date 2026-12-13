// Compatibility invites: the inviter's first name and sign travel in the URL
// fragment (#...), which browsers never send to the server.
import { getAllSlugs } from '@/lib/zodiacData'

const b64url = (bytes) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
const unb64url = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0))

export function cleanName(name) {
  return String(name || '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 24)
}

export function encodeInvite({ name, sign }) {
  return b64url(new TextEncoder().encode(JSON.stringify({ n: cleanName(name), s: sign })))
}

export function decodeInvite(hash) {
  try {
    const raw = String(hash || '').replace(/^#/, '')
    if (!raw || raw.length > 200) return null
    const v = JSON.parse(new TextDecoder().decode(unb64url(raw)))
    if (!getAllSlugs().includes(v?.s)) return null
    return { name: cleanName(v.n), sign: v.s }
  } catch { return null }
}
