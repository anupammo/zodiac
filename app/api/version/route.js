import { NextResponse } from 'next/server'

// Which build the server is on, for the update prompt (components/AppUpdate.js): when an
// open page already is that build, a waiting service worker can take over without a reload.
// Built once per deploy and served as a static file: it never wakes the database.
export const dynamic = 'force-static'

export function GET() {
  return NextResponse.json({ version: process.env.NEXT_PUBLIC_APP_VERSION || 'dev', built: process.env.NEXT_PUBLIC_BUILD_TIME || null })
}
