// Walks content/yearly/schema.js against a language object (pure; used by the validator
// test, by tools/yearly-skeleton.mjs and, for the "is this language ready" check, by the pages).
import { SCHEMA } from '@/content/yearly/schema'

/** A blank object with every key of the schema ('' for texts, ['', ''] for pairs). */
export function blank(spec = SCHEMA) {
  switch (spec.kind) {
    case 'text': return ''
    case 'list': return Array.from({ length: spec.n }, () => blank(spec.item))
    case 'pairs': return Array.from({ length: spec.n }, () => [blank(spec.q), blank(spec.a)])
    case 'map': return Object.fromEntries(spec.keys.map((k) => [k, blank(spec.item)]))
    case 'obj': return Object.fromEntries(Object.entries(spec.fields).map(([k, v]) => [k, blank(v)]))
    default: throw new Error(`unknown spec kind ${spec.kind}`)
  }
}

/**
 * Every text of `value` with its spec and key path: [{ path, spec, text }], plus structural
 * problems (missing or extra keys, wrong lengths) in `problems`.
 */
export function walk(value, spec = SCHEMA, path = '', out = { texts: [], problems: [] }) {
  const here = path || '(root)'
  switch (spec.kind) {
    case 'text':
      if (typeof value !== 'string') out.problems.push(`${here}: expected a string`)
      else out.texts.push({ path, spec, text: value })
      break
    case 'list':
      if (!Array.isArray(value) || value.length !== spec.n) { out.problems.push(`${here}: expected an array of ${spec.n}`); break }
      value.forEach((v, i) => walk(v, spec.item, `${path}.${i}`, out))
      break
    case 'pairs':
      if (!Array.isArray(value) || value.length !== spec.n) { out.problems.push(`${here}: expected ${spec.n} [question, answer] pairs`); break }
      value.forEach((p, i) => {
        if (!Array.isArray(p) || p.length !== 2) { out.problems.push(`${path}.${i}: expected [question, answer]`); return }
        walk(p[0], spec.q, `${path}.${i}.q`, out)
        walk(p[1], spec.a, `${path}.${i}.a`, out)
      })
      break
    case 'map':
    case 'obj': {
      const keys = spec.kind === 'map' ? spec.keys : Object.keys(spec.fields)
      if (!value || typeof value !== 'object' || Array.isArray(value)) { out.problems.push(`${here}: expected an object`); break }
      for (const k of keys) {
        const p = path ? `${path}.${k}` : k
        if (!(k in value)) out.problems.push(`${p}: missing`)
        else walk(value[k], spec.kind === 'map' ? spec.item : spec.fields[k], p, out)
      }
      for (const k of Object.keys(value)) if (!keys.includes(k)) out.problems.push(`${path ? `${path}.` : ''}${k}: not in the schema`)
      break
    }
    default: out.problems.push(`${here}: unknown spec kind ${spec.kind}`)
  }
  return out
}

export const placeholders = (s) => [...String(s).matchAll(/\{(\w+)\}/g)].map((m) => m[1])
let seg
export const graphemes = (s) => { seg ||= new Intl.Segmenter(undefined, { granularity: 'grapheme' }); return [...seg.segment(String(s))].length }
export const words = (s) => String(s).trim().split(/\s+/).filter(Boolean).length

/** True when a language object has every text filled (the pages' "ready" check). */
export function complete(value) {
  const { texts, problems } = walk(value)
  return !problems.length && texts.every((t) => t.text.trim() !== '')
}
