// The yearly forecast texts (content/yearly/{en,hi,bn}.js) against content/yearly/schema.js:
// every key, exact array lengths, allowed and required placeholders, length bounds and the
// banned-phrase lists. A language file that is missing is skipped; one with READY = false
// may leave texts empty ('' is "not written yet") but every text already written is checked.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { LOCALES, LOCALE_SLACK, BANNED, BANNED_EXEMPT } from '../../content/yearly/schema.js'
import { walk, placeholders, graphemes, words } from '../../lib/yearly/schemaWalk.js'

const file = (l) => new URL(`../../content/yearly/${l}.js`, import.meta.url)
const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
// At the start of a word: after the start of the text, a space or punctuation.
const bannedRe = (phrase) => new RegExp(`(?:^|[\\s\\p{P}])${escape(phrase)}`, 'iu')

for (const l of LOCALES) {
  test(`content/yearly/${l}.js follows the schema`, async (t) => {
    if (!fs.existsSync(file(l))) return t.skip(`content/yearly/${l}.js is missing`)
    const mod = await import(file(l).href)
    const value = mod.default
    const ready = mod.READY === true
    const { texts, problems } = walk(value)
    assert.deepEqual(problems, [], `structure:\n${problems.join('\n')}`)

    const [lo, hi] = LOCALE_SLACK[l]
    const bad = []
    let empty = 0
    const seen = new Map()
    for (const { path, spec, text } of texts) {
      if (text.trim() === '') { empty++; continue }
      const used = placeholders(text)
      for (const p of used) if (!spec.ph.includes(p)) bad.push(`${path}: {${p}} is not allowed here (allowed: ${spec.ph.map((x) => `{${x}}`).join(' ') || 'none'})`)
      for (const p of spec.req) if (!used.includes(p)) bad.push(`${path}: needs {${p}}`)
      if (/\{[^}]*$|^[^{]*\}/.test(text) || /\{\s|\s\}/.test(text)) bad.push(`${path}: broken braces`)
      if (spec.words) {
        const n = words(text.replace(/\{\w+\}/g, 'x'))
        const min = Math.floor(spec.words[0] * lo), max = Math.ceil(spec.words[1] * hi)
        if (n < min || n > max) bad.push(`${path}: ${n} words (allowed ${min}-${max})`)
      }
      if (spec.chars) {
        const n = graphemes(text.replace(/\{\w+\}/g, 'Xxxxx'))
        if (n < spec.chars[0] || n > spec.chars[1]) bad.push(`${path}: ${n} characters with placeholders counted as 5 (allowed ${spec.chars[0]}-${spec.chars[1]})`)
      }
      if (text !== text.trim() || /\s{2,}/.test(text)) bad.push(`${path}: extra spaces`)
      // One sentence (station and stationHouse lines: the page's sentence-overlap metric counts whole sentences).
      if (spec.one && /[.!?।]\s/.test(text.trim().slice(0, -1))) bad.push(`${path}: more than one sentence`)
      if (!BANNED_EXEMPT.some((p) => path.startsWith(p))) {
        for (const phrase of BANNED[l]) if (bannedRe(phrase).test(text)) bad.push(`${path}: banned phrase "${phrase}"`)
      }
      // The same long text twice is a copy-paste slip (variants must differ).
      if (spec.words && spec.words[1] >= 20) {
        if (seen.has(text)) bad.push(`${path}: same text as ${seen.get(text)}`)
        else seen.set(text, path)
      }
    }
    assert.deepEqual(bad, [], bad.join('\n'))
    if (ready) assert.equal(empty, 0, `READY = true but ${empty} texts are empty`)
    else if (empty) t.diagnostic(`${l}: ${empty} of ${texts.length} texts still empty (READY = false)`)
  })
}

test('every language fills the same keys (no language has a key the others lack)', async () => {
  const present = []
  for (const l of LOCALES) if (fs.existsSync(file(l))) present.push([l, walk((await import(file(l).href)).default).texts.map((x) => x.path).join('\n')])
  for (const [l, keys] of present.slice(1)) assert.equal(keys, present[0][1], `${l} and ${present[0][0]} differ in keys`)
})
