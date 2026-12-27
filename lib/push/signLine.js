// The morning notification text for a remembered sun sign (docs/PUSH.md "Sign reminders").
// Pure and tiny: the server writes the real notification with it (./signText.js) and the
// sign reminder panel shows the same text as its preview.
// `m` is the `reminders.sign` messages object: { title, body, short }.
// `dos` are today's do's in order (objects with { id, text } or plain strings); the first
// one that keeps the body within `max` characters is used, else the short form (no do).

export const SIGN_LINE_MAX = 110

const fill = (s, v) => String(s || '').replace(/\{(\w+)\}/g, (_, k) => v[k] ?? '')
const len = (s) => [...s].length

export function signLine({ m, name, color, number, dos = [], max = SIGN_LINE_MAX }) {
  const title = fill(m.title, { sign: name })
  for (const d of dos) {
    const text = typeof d === 'string' ? d : d?.text
    if (!text) continue
    const body = fill(m.body, { sign: name, color, number, do: text })
    if (len(body) <= max) return { title, body, doId: typeof d === 'string' ? null : d.id ?? null }
  }
  return { title, body: fill(m.short, { sign: name, color, number }), doId: null }
}

/** The lucky colour as it reads inside the sentence: lower case in English; Bengali drops a trailing "রং" (the template says it). */
export function colorInLine(locale, label) {
  const s = String(label || '')
  if (locale === 'en') return s.toLowerCase()
  if (locale === 'bn') return s.replace(/\s*রং$/, '')
  return s
}
