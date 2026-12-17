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
    return purgeVendor.OnceExit(root, helpers)
  },
})
module.exports.postcss = true
