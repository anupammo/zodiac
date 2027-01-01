// A tiny shared store between the hero's two client islands: the birth-date
// form (components/ZodiacFinder.js) publishes the visitor's sign, and the
// wheel's centre (components/WheelSky.js) spins to it. A module store, not a
// context, so the server-rendered wheel between them stays a server component.
//
// State: null (today's sky) or { i, slug, name, element, dates, traits, system,
// birthDate, born, wait, nudge, n } where i is the sign's index in zodiac order
// (Aries 0), wait asks the wheel to start once a scroll has settled, nudge asks
// for the short way round (a system switch, not a new date) and n changes on
// every reveal, so asking for the same sign twice still spins. The form clears
// it when it unmounts, so a page restored by Back never replays a reveal.

let state = null
let n = 0
// The `n` of the reveal whose ring has stopped (the wheel calls markLanded as the
// answer shows), so a result card elsewhere on the page can arrive with it.
let landed = 0
const subs = new Set()
const emit = () => subs.forEach((fn) => fn())

export function revealSign(sign) { state = { ...sign, n: ++n }; emit() }
export function clearReveal() { if (state) { state = null; emit() } }
export function subscribeReveal(fn) { subs.add(fn); return () => subs.delete(fn) }
export const getReveal = () => state
export const getServerReveal = () => null
export function markLanded(k) { if (landed !== k) { landed = k; emit() } }
export const getLanded = () => landed
export const getServerLanded = () => 0
