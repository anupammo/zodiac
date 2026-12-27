// "Remember my sign": the visitor's sun sign, kept on this device (localStorage, no
// login). It is sent to the server only if a morning reminder is turned on for it
// (components/kit/SignReminder.js; docs/PUSH.md "Sign reminders"). Read by the horoscope
// page, the home page and the compatibility checker; set from MySignButton.
import { useSyncExternalStore } from 'react'
import { SIGN_SLUGS } from '@/lib/signSlugs'

export const MY_SIGN_KEY = 'zs.mySign'
const listeners = new Set()

export function getMySign() {
  try {
    const v = JSON.parse(localStorage.getItem(MY_SIGN_KEY) || 'null')
    return v && SIGN_SLUGS.includes(v.slug) ? v.slug : null
  } catch { return null }
}

export function setMySign(slug) {
  try {
    if (slug && SIGN_SLUGS.includes(slug)) localStorage.setItem(MY_SIGN_KEY, JSON.stringify({ slug, v: 1 }))
    else localStorage.removeItem(MY_SIGN_KEY)
  } catch { /* storage blocked: nothing is remembered */ }
  // Pages reserve space for "my sign" blocks before paint from this attribute (MySignScript).
  if (getMySign()) document.documentElement.setAttribute('data-mysign', '1')
  else document.documentElement.removeAttribute('data-mysign')
  listeners.forEach((fn) => fn())
}

export function subscribeMySign(fn) {
  listeners.add(fn)
  const onStorage = (e) => { if (e.key === MY_SIGN_KEY) fn() }
  window.addEventListener('storage', onStorage)
  return () => { listeners.delete(fn); window.removeEventListener('storage', onStorage) }
}

/** The remembered sign slug, or null (always null on the server and in the first client render). */
export function useMySign() {
  return useSyncExternalStore(subscribeMySign, getMySign, () => null)
}
