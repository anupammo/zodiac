'use client'
import { createContext, useCallback, useContext, useRef, useState } from 'react'

// One persistent polite live region for the whole app. Screen readers only
// announce changes to a region that already exists, so it is mounted once and
// components call announce(text) instead of rendering their own.
const AnnounceContext = createContext(() => {})

export function AnnounceProvider({ children }) {
  const [message, setMessage] = useState('')
  const timer = useRef(null)
  const announce = useCallback((text) => {
    clearTimeout(timer.current)
    // Clear first so the same text twice in a row is still announced.
    setMessage('')
    timer.current = setTimeout(() => setMessage(text || ''), 50)
  }, [])
  return (
    <AnnounceContext.Provider value={announce}>
      {children}
      <div className="visually-hidden" role="status" aria-live="polite" aria-atomic="true">{message}</div>
    </AnnounceContext.Provider>
  )
}

export function useAnnounce() {
  return useContext(AnnounceContext)
}
