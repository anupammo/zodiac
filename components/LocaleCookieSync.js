'use client'
import { useEffect } from 'react'
import { useLocale } from 'next-intl'

// Pages can come from the service worker without passing the middleware, so the
// NEXT_LOCALE cookie could keep an old language and send a later unprefixed
// (English) URL back to it. Keep the cookie in step with the page being shown.
export default function LocaleCookieSync() {
  const locale = useLocale()
  useEffect(() => {
    document.cookie = `NEXT_LOCALE=${locale};path=/;max-age=31536000;samesite=lax`
  }, [locale])
  return null
}
