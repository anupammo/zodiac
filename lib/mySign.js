// "Remember my sign": the visitor's sun sign, kept on this device (localStorage, no
// login). It is sent to the server only if a morning reminder is turned on for it
// (components/kit/SignReminder.js; docs/PUSH.md "Sign reminders"). Read by the horoscope
// page, the home page and the compatibility checker; set from MySignButton.
// It is always a tropical (Western) slug: horoscopes, the sign pill and the morning and
// month-ahead reminders all follow it. A Sidereal answer in the home finder or the Vedic yearly
// hub saves the Western sign of the same birth date instead (RevealSignButton in
// components/kit/MySignButton.js, lib/zodiacLogic.js signToRemember). Stored as { slug, v: 1, sys: 'tropical', from? }; `from: 'sidereal'` marks
// a sign saved from a Sidereal answer. Values without `sys` (saved before 2027) are tropical.
import { useSyncExternalStore } from 'react'
import { SIGN_SLUGS } from '@/lib/signSlugs'

export const MY_SIGN_KEY = 'zs.mySign'
const listeners = new Set()

export function getMySign() {
  try {
    const v = JSON.parse(localStorage.getItem(MY_SIGN_KEY) || 'null')
    return v && SIGN_SLUGS.includes(v.slug) && (v.sys == null || v.sys === 'tropical') ? v.slug : null
  } catch { return null }
}

/** The stored value for a slug (pure; unit-tested). from: 'sidereal' when saved from a Sidereal answer. */
export function mySignValue(slug, { from } = {}) {
  return from === 'sidereal' ? { slug, v: 1, sys: 'tropical', from } : { slug, v: 1, sys: 'tropical' }
}

/** Saves a tropical (Western) sign slug, or forgets the sign with null. */
export function setMySign(slug, opts) {
  try {
    if (slug && SIGN_SLUGS.includes(slug)) localStorage.setItem(MY_SIGN_KEY, JSON.stringify(mySignValue(slug, opts)))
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
