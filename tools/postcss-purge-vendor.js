// PostCSS plugin: PurgeCSS for Bootstrap and Font Awesome only (see postcss.config.js).
const purgeMod = require('@fullhuman/postcss-purgecss')
const purge = purgeMod.default || purgeMod

const purgeVendor = purge({
  content: [
    './app/**/*.{js,jsx}',
    './components/**/*.{js,jsx}',
    './lib/**/*.{js,jsx}',
    './content/**/*.json',
    './messages/*.json',
  ],
  // Keep tokens like `fa-moon`, `col-lg-6`, `h-100`, `me-2` found anywhere in source.
  defaultExtractor: (s) => s.match(/[\w-/:%.]+(?<!:)/g) || [],
  safelist: {
    standard: [/^fa-(solid|regular|brands|spin|pulse|fw|lg|xl|2x)$/, 'fas', 'far', 'fab', 'show', 'active', 'disabled', 'visually-hidden', 'visually-hidden-focusable'],
    // Root variables, @font-face and keyframes are kept; :root/html/body rules always survive.
    variables: [/^--/],
  },
  variables: false,
  keyframes: true,
  fontFace: false,
})

// The purged result depends on the app's source, not only on the vendor file, so
// tell webpack about those files: otherwise its persistent cache (also restored
// on CI/Vercel) keeps serving an old purge and newly used classes go missing.
const path = require('path')
const fs = require('fs')
function sourceFiles() {
  const out = []
  for (const dir of ['app', 'components', 'lib', 'content', 'messages']) {
    const abs = path.resolve(dir)
    let names = []
    try { names = fs.readdirSync(abs, { recursive: true }) } catch { continue }
    for (const n of names) if (/\.(jsx?|json)$/.test(n)) out.push(path.join(abs, n))
  }
  return out
}

module.exports = () => ({
  postcssPlugin: 'purge-vendor-css',
  OnceExit(root, helpers) {
    const file = root.source?.input?.file || ''
    if (!/node_modules[\\/](bootstrap|@fortawesome)[\\/]/.test(file)) return
    for (const f of sourceFiles()) helpers.result.messages.push({ type: 'dependency', plugin: 'purge-vendor-css', file: f, parent: file })
    const done = purgeVendor.OnceExit(root, helpers)
    if (/[\\/]@fortawesome[\\/]/.test(file)) return Promise.resolve(done).then(() => useIconSubset(root, file, helpers))
    return done
  },
})

// Font Awesome's fonts hold ~2,000 icons (about 300 KB); the site uses about a hundred.
// After the purge, point the three Font Awesome 6 faces at subsets that hold only the
// glyphs in app/_fa/codepoints.txt (made by tools/fa-subset.py from the same font
// files, so icons look the same), and drop the v4/v5 compatibility faces, which
// nothing here uses. Fails the build if a kept icon rule has no glyph in the subset.
const FA_DIR = path.resolve('app/_fa')
function cssStringToCodepoint(v) {
  const m = /^["'](.*)["']$/.exec(v.trim())
  if (!m) return null
  const body = m[1]
  const hex = /^\\([0-9a-fA-F]{1,6})\s?$/.exec(body)
  if (hex) return parseInt(hex[1], 16)
  if (/^\\.$/.test(body)) return body.codePointAt(1)
  if ([...body].length === 1) return body.codePointAt(0)
  return null
}
function useIconSubset(root, file, helpers) {
  const listFile = path.join(FA_DIR, 'codepoints.txt')
  helpers.result.messages.push({ type: 'dependency', plugin: 'purge-vendor-css', file: listFile, parent: file })
  const have = new Set(fs.readFileSync(listFile, 'utf8').split(/\s+/).filter((l) => l && !l.startsWith('#')).map((h) => parseInt(h, 16)))
  const missing = new Set()
  root.walkDecls('--fa', (d) => {
    const cp = cssStringToCodepoint(d.value)
    if (cp == null) throw d.error(`Font Awesome: can't read the icon codepoint ${d.value}`)
    if (!have.has(cp)) missing.add(cp.toString(16))
  })
  if (missing.size) {
    throw new Error(`Font Awesome icons used but missing from the subset fonts: ${[...missing].join(' ')}. ` +
      'Add them to app/_fa/codepoints.txt and run `python3 tools/fa-subset.py`.')
  }
  const rel = path.relative(path.dirname(file), FA_DIR).split(path.sep).join('/')
  root.walkAtRules('font-face', (rule) => {
    let family = ''
    rule.walkDecls('font-family', (d) => { family = d.value.replace(/["']/g, '') })
    if (!/^Font Awesome 6 (Free|Brands)$/.test(family)) return rule.remove()
    rule.walkDecls('src', (d) => {
      const m = /fa-(solid-900|regular-400|brands-400)\.woff2/.exec(d.value)
      if (!m) throw d.error('Font Awesome: unexpected @font-face src')
      d.value = `url(${rel}/fa-${m[1]}.woff2) format("woff2")`
    })
  })
}
module.exports.postcss = true
