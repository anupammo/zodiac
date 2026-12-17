// Next's default PostCSS steps, plus PurgeCSS for the two big third-party
// stylesheets (Bootstrap and Font Awesome, ~300 kB together) so the inlined
// CSS only carries the rules the app uses. The app's own CSS is never purged.
module.exports = {
  plugins: [
    'postcss-flexbugs-fixes',
    ['postcss-preset-env', { autoprefixer: { flexbox: 'no-2009' }, stage: 3, features: { 'custom-properties': false } }],
    './tools/postcss-purge-vendor.js',
  ],
}
