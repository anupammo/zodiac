'use client'
// The New Year wish at the top of the home hero, 1–10 January 2027 (India time). The page
// renders it only inside the window (lib/newYear.js); the inline script before it hides it
// before paint on a stale copy or once closed, so it never moves the hero. Strings come from
// the server (messages "newYear"), so this island needs no client messages.
import { useEffect, useLayoutEffect } from 'react'
import { Link } from '@/i18n/navigation'
import { track } from '@/lib/analytics'
import { NEW_YEAR, NEW_YEAR_END, NEW_YEAR_SCRIPT, newYearOff } from '@/lib/newYear'

const off = () => document.documentElement.hasAttribute('data-ny-off')
const hide = () => document.documentElement.setAttribute('data-ny-off', '')
const store = (v) => { try { localStorage.setItem(NEW_YEAR.storageKey, v) } catch { /* storage blocked */ } }
// The stored value, or undefined when storage is blocked.
const stored = () => { try { return localStorage.getItem(NEW_YEAR.storageKey) } catch { return undefined } }

// `title` arrives with its year already wrapped (t.rich, a gold shimmer on the year).
export default function NewYearWish({ title, text, cta, close }) {
  // Client-side navigation to home (the logo, the tab bar) never runs the inline script, so
  // the same check runs here, after the DOM is in and before the browser paints it. On a
  // full load the script has already done it, and this changes nothing.
  useLayoutEffect(() => {
    if (!off() && newYearOff(Date.now(), stored())) hide()
  }, [])

  useEffect(() => {
    if (off()) return
    // Counted once per device (not per view): the counters are daily totals in the database.
    // With storage blocked there is no way to tell a repeat view, so nothing is counted.
    if (stored() === null) {
      store('seen')
      if (stored() === 'seen') track('new_year', 'shown')
    }
    // A tab left open past the window: leave with the window.
    const left = NEW_YEAR_END - Date.now()
    if (left > 0 && left < 864e5) { const id = setTimeout(hide, left); return () => clearTimeout(id) }
  }, [])

  const dismiss = () => {
    store('closed'); track('new_year', 'dismiss'); hide()
    // The wish is gone: keep keyboard and screen-reader users in place, on the headline.
    const h1 = document.getElementById('home-title')
    if (h1) { h1.setAttribute('tabindex', '-1'); h1.focus({ preventScroll: true }) }
  }

  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: NEW_YEAR_SCRIPT }} />
      <aside className="ny-wish" aria-labelledby="ny-wish-title">
        <svg className="ny-spark" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
          <path d="M12 0c.9 6.2 5.8 11.1 12 12-6.2.9-11.1 5.8-12 12-.9-6.2-5.8-11.1-12-12C6.2 11.1 11.1 6.2 12 0z" />
          <path className="ny-spark-sm" d="M20 1c.3 1.8 1.2 2.7 3 3-1.8.3-2.7 1.2-3 3-.3-1.8-1.2-2.7-3-3 1.8-.3 2.7-1.2 3-3z" />
        </svg>
        <div className="ny-body">
          <p className="ny-title" id="ny-wish-title">
            {title}
          </p>
          <p className="ny-text">
            {text}{' '}
            <Link href={NEW_YEAR.href} prefetch={false} className="ny-cta" onClick={() => track('new_year', 'click')}>
              {cta}<span aria-hidden="true">&nbsp;→</span>
            </Link>
          </p>
        </div>
        <button type="button" className="ny-close" onClick={dismiss} aria-label={close} title={close}>
          <i className="fas fa-xmark" aria-hidden="true" />
        </button>
      </aside>
    </>
  )
}
