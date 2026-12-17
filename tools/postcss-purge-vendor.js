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

module.exports = () => ({
  postcssPlugin: 'purge-vendor-css',
  OnceExit(root, helpers) {
    const file = root.source?.input?.file || ''
    if (/node_modules[\\/](bootstrap|@fortawesome)[\\/]/.test(file)) return purgeVendor.OnceExit(root, helpers)
  },
})
module.exports.postcss = true
