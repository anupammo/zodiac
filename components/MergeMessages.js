'use client'
// A nested provider replaces its parent's messages, so merge: the document's
// namespaces plus this page's (components/RouteMessages.js).
import { useMemo } from 'react'
import { NextIntlClientProvider, useMessages } from 'next-intl'

export default function MergeMessages({ locale, messages, children }) {
  const parent = useMessages()
  const merged = useMemo(() => ({ ...parent, ...messages }), [parent, messages])
  return <NextIntlClientProvider locale={locale} messages={merged}>{children}</NextIntlClientProvider>
}
