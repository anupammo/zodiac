'use client'
import { createContext, useContext, useEffect, useState } from 'react'

// The phone top bar shows a title and, on pages one level down, a back link.
// Navbar works both out from the path; a page can override them (for example
// a sign page shows the sign's name) by rendering <NavMeta title back />.
const Ctx = createContext({ meta: null, setMeta: () => {}, notFound: false })

// notFound: this document is the 404 page (app/global-not-found.js), so the shell
// must not mark the section the mistyped address happens to start with.
export function PageChromeProvider({ notFound = false, children }) {
  const [meta, setMeta] = useState(null)
  return <Ctx.Provider value={{ meta, setMeta, notFound }}>{children}</Ctx.Provider>
}

export const usePageChrome = () => useContext(Ctx).meta
export const useIsNotFoundDocument = () => useContext(Ctx).notFound

// back: { href, label }. Renders nothing; clears itself when the page goes.
export function NavMeta({ title, back }) {
  const { setMeta } = useContext(Ctx)
  const href = back?.href
  const label = back?.label
  useEffect(() => {
    setMeta({ title, back: href ? { href, label } : undefined })
    return () => setMeta(null)
  }, [title, href, label, setMeta])
  return null
}
