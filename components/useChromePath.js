'use client'
import { useState } from 'react'
import { usePathname } from '@/i18n/navigation'
import { useIsNotFoundDocument } from '@/components/PageChrome'

// What the shell is drawn for on the 404 page: a path no section, tab or back
// link matches (_-prefixed folders are private in app/, so no page has it).
export const NOT_FOUND_PATH = '/_404'

// The path the shell (top bar, tab bar, footer) is drawn for.
// Offline, the service worker answers ANY page with the one cached /offline
// document, so the address bar (say /bn/horoscope) no longer matches the page the
// server rendered. The offline page's inline script marks <html> before React
// starts; while that mark is there the shell is drawn for '/offline', exactly as
// the server drew it, so hydration matches and React keeps the page as it is.
function isOfflineShell() {
  return typeof document !== 'undefined' && document.documentElement.hasAttribute('data-offline-lang')
}

export default function useChromePath() {
  const pathname = usePathname() || '/'
  const notFound = useIsNotFoundDocument()
  // The path the offline shell was opened at; once the visitor moves on, the
  // shell follows the real path again.
  const [shellAt] = useState(() => (isOfflineShell() ? pathname : null))
  // Same for the 404 page: /today/typo is not the Today page, so nothing is
  // marked current and the phone bar shows no back link.
  const [missingAt] = useState(() => (notFound ? pathname : null))
  if (shellAt !== null && pathname === shellAt) return '/offline'
  if (missingAt !== null && pathname === missingAt) return NOT_FOUND_PATH
  return pathname
}
