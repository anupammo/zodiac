// Writes an empty content/yearly/<locale>.js with every key of content/yearly/schema.js,
// or (with --keys) lists every key path with its bounds and placeholders, for writers.
//   node --import ./tests/alias.mjs tools/yearly-skeleton.mjs --keys [prefix]
//   node --import ./tests/alias.mjs tools/yearly-skeleton.mjs --write hi   (refuses to overwrite)
import fs from 'node:fs'
import { blank, walk } from '@/lib/yearly/schemaWalk'

const [mode, arg] = process.argv.slice(2)
if (mode === '--keys') {
  const { texts } = walk(blank())
  for (const { path, spec } of texts) {
    if (arg && !path.startsWith(arg)) continue
    const b = [spec.words && `${spec.words[0]}-${spec.words[1]} words`, spec.chars && `${spec.chars[0]}-${spec.chars[1]} chars`].filter(Boolean).join(', ')
    const ph = spec.ph.length ? ` ph: ${spec.ph.map((p) => `{${p}}${spec.req.includes(p) ? '*' : ''}`).join(' ')}` : ''
    console.log(`${path}  (${b})${ph}`)
  }
} else if (mode === '--write' && arg) {
  const file = new URL(`../content/yearly/${arg}.js`, import.meta.url)
  if (fs.existsSync(file)) { console.error(`${file.pathname} exists; not overwritten`); process.exit(1) }
  fs.writeFileSync(file, `${HEADER(arg)}export const READY = false\n\nexport default ${JSON.stringify(blank(), null, 2)}\n`)
  console.log(`wrote ${file.pathname}`)
} else {
  console.error('usage: --keys [prefix] | --write <locale>')
  process.exit(1)
}

function HEADER(l) {
  return `// Yearly forecast texts, ${l}: written natively (not translated) to content/yearly/schema.js.
// READ docs/YEARLY_2027.md ("Tone", "For writers", the English sample) and the computed
// facts (node --import ./tests/alias.mjs tools/yearly-facts.mjs) before writing.
// Fill every '' below; set READY = true when done (then tests/unit/yearly-content.test.mjs
// requires every text; until then it checks only the texts already written).
// Plain strings; straight quotes inside are fine, curly ones are preferred for prose.

`
}
