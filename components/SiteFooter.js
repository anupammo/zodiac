'use client'
import { usePathname } from '@/i18n/navigation'

// App screens (tools you use, not pages you read) get no marketing footer.
const APP_ROUTES = ['/today', '/family', '/achievements', '/account', '/compatibility/invite']

export default function SiteFooter({ children }) {
  const pathname = usePathname() || '/'
  if (APP_ROUTES.some((r) => pathname === r || pathname.startsWith(r + '/'))) return null
  return children
}
