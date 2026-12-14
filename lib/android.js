// Digital Asset Links for the Android app (Trusted Web Activity).
const FP_RE = /^([0-9A-F]{2}:){31}[0-9A-F]{2}$/

export function assetLinks(env = process.env) {
  const pkg = (env.ANDROID_PACKAGE || 'app.zodiacsign.twa').trim()
  const prints = (env.ANDROID_CERT_SHA256 || '').split(',').map((s) => s.trim().toUpperCase()).filter((s) => FP_RE.test(s))
  if (!prints.length || !/^[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*)+$/.test(pkg)) return []
  return [{
    relation: ['delegate_permission/common.handle_all_urls'],
    target: { namespace: 'android_app', package_name: pkg, sha256_cert_fingerprints: prints },
  }]
}
