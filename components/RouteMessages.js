// Adds one page's client message namespaces (i18n/clientNamespaces.js ROUTE_NAMESPACES)
// to those the document already sends, so each page ships only the strings its own
// client components use. Server component: wrap the page's content in it.
import { getMessages } from 'next-intl/server'
import { pickMessages, ROUTE_NAMESPACES } from '@/i18n/clientNamespaces'
import MergeMessages from '@/components/MergeMessages'

export default async function RouteMessages({ locale, route, children }) {
  const list = ROUTE_NAMESPACES[route]
  if (!list) throw new Error(`RouteMessages: no ROUTE_NAMESPACES entry for "${route}" in i18n/clientNamespaces.js`)
  if (!list.length) return children
  const messages = await getMessages({ locale })
  return <MergeMessages locale={locale} messages={pickMessages(messages, list)}>{children}</MergeMessages>
}

/** The layout.js of a folder under app/[locale]: export default routeLayout('today'). */
export function routeLayout(route) {
  return async function RouteLayout({ children, params }) {
    const { locale } = await params
    return <RouteMessages locale={locale} route={route}>{children}</RouteMessages>
  }
}
