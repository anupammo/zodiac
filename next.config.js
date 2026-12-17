/** @type {import('next').NextConfig} */
const withPWA = require('@ducanh2912/next-pwa').default({
  dest: 'public',
  register: true,
  skipWaiting: true,
  disable: process.env.NODE_ENV === 'development',
  fallbacks: {
    document: '/offline',
  },
})
const withNextIntl = require('next-intl/plugin')('./i18n/request.js')

const nextConfig = {
  reactStrictMode: true,
  // Lets a second build run beside a running one (local checks only).
  distDir: process.env.NEXT_DIST_DIR || '.next',
  // Inline the CSS into the HTML: no render-blocking stylesheet requests on first load.
  experimental: { inlineCss: true },
  // One CSS chunk for the browser, so the cascade always follows import order
  // (Bootstrap, Font Awesome, then ours). Split chunks can be emitted in any order,
  // which once let Bootstrap's defaults override the theme.
  webpack(config, { isServer }) {
    if (!isServer && config.optimization?.splitChunks) {
      config.optimization.splitChunks.cacheGroups = {
        ...config.optimization.splitChunks.cacheGroups,
        styles: { name: 'styles', type: 'css/mini-extract', chunks: 'all', enforce: true, priority: 100 },
      }
    }
    return config
  },
  // Show "Sign in with Google" only when the Google keys (or the local test login) are set.
  env: {
    NEXT_PUBLIC_ACCOUNTS: (process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET) || (process.env.AUTH_TEST_LOGIN === '1' && !process.env.VERCEL) ? '1' : '',
  },
  images: {
    unoptimized: true,
  },
  // Apps installed before per-language manifests still check /manifest.json for updates.
  async rewrites() {
    return [
      { source: '/manifest.json', destination: '/manifests/en.webmanifest' },
      { source: '/.well-known/assetlinks.json', destination: '/api/assetlinks' },
    ]
  },
}

module.exports = withPWA(withNextIntl(nextConfig))
