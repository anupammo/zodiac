'use client'

// "Go back" on the 404 page, offered only when the visitor came from another page
// of this site in this tab: history.length alone also counts a search engine or
// another site (and a fresh tab's blank page), and sending someone back there is
// the opposite of what this page is for. The slot is always drawn (empty and
// invisible until then), so nothing on the page moves when the button appears.
import { useEffect, useState } from 'react'

function cameFromThisSite() {
  try {
    return window.history.length > 1 && !!document.referrer && new URL(document.referrer).origin === window.location.origin
  } catch {
    return false
  }
}

export default function LostBack({ label }) {
  const [canGoBack, setCanGoBack] = useState(false)
  useEffect(() => { setCanGoBack(cameFromThisSite()) }, [])
  return (
    <div className="lost-back">
      {canGoBack && (
        <button type="button" className="lost-back-btn" onClick={() => window.history.back()}>
          <i className="fas fa-arrow-left me-2" aria-hidden="true" />{label}
        </button>
      )}
    </div>
  )
}
