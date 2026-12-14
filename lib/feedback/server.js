// Server-only: messages from the feedback form.
import { neon } from '@neondatabase/serverless'

export const KINDS = ['idea', 'problem', 'content', 'language', 'other']
const LOCALES = ['en', 'hi', 'bn']
const SOURCE_RE = /^[a-z0-9-]{0,32}$/
// Strip control characters but keep newlines and every script (Devanagari, Bengali, emoji).
const clean = (s, max) => String(s || '').replace(/[\u0000-\u0009\u000B-\u001F\u007F]/g, '').replace(/\n{3,}/g, '\n\n').trim().slice(0, max)

export const feedbackConfigured = () => Boolean(process.env.DATABASE_URL)

/** Returns a clean row or null. `website` is a honeypot real people never fill. */
export function parseFeedback(body) {
  if (!body || typeof body !== 'object' || body.website) return null
  const message = clean(body.message, 1500)
  if (message.length < 3) return null
  const rating = Number.isInteger(body.rating) && body.rating >= 1 && body.rating <= 5 ? body.rating : null
  return {
    locale: LOCALES.includes(body.locale) ? body.locale : 'en',
    rating,
    kind: KINDS.includes(body.kind) ? body.kind : 'other',
    message,
    contact: clean(body.contact, 120).replace(/\n/g, ' ') || null,
    source: SOURCE_RE.test(body.source || '') ? body.source || '' : '',
  }
}

export async function saveFeedback(f) {
  const sql = neon(process.env.DATABASE_URL)
  const rows = await sql`INSERT INTO feedback (locale, rating, kind, message, contact, source)
    VALUES (${f.locale}, ${f.rating}, ${f.kind}, ${f.message}, ${f.contact}, ${f.source}) RETURNING id`
  return rows[0]?.id
}
