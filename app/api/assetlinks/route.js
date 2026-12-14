import { NextResponse } from 'next/server'
import { assetLinks } from '@/lib/android'

// Served at /.well-known/assetlinks.json (see next.config.js). Proves to Android
// that the Play Store app (a Trusted Web Activity) and this site belong together,
// so the app opens full screen without a browser bar.
// Set in Vercel once the app is signed:
//   ANDROID_PACKAGE       e.g. app.zodiacsign.twa
//   ANDROID_CERT_SHA256   one or more SHA-256 fingerprints, comma separated
//                         (Play Console → App integrity → App signing key)
export const dynamic = 'force-dynamic'

export function GET() {
  return NextResponse.json(assetLinks(), { headers: { 'cache-control': 'public, max-age=3600' } })
}
