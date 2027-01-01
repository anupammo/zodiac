// The New Year 2027 wish in the home hero (components/NewYearWish.js). Date-bound like
// the sky explainers (lib/sky/explainers.js showFrom/showUntil): whole days in India time
// (lib/siteDay.js), both ends included. After `until` it is gone by itself, with no deploy:
// - the home page revalidates hourly (app/[locale]/page.js), so a fresh render leaves it out;
// - an inline script (NEW_YEAR_SCRIPT) hides it before paint on a stale copy (CDN, service
//   worker cache, a tab left open) when the device clock is outside the window, or when the
//   visitor closed it.
// Light (Intl only), safe on the server and in the browser.
import { siteDayKey } from '@/lib/siteDay'

export const NEW_YEAR = {
  year: 2027,
  from: '2027-01-01',
  until: '2027-01-10',
  // The primary link. The 2027 yearly forecast will live at /horoscope/2027 (being built);
  // until it is live this opens the horoscope page on its Yearly tab (HoroscopeView reads
  // ?period=). Switch to '/horoscope/2027' here, the only place the link is set.
  href: '/horoscope?period=yearly',
  // localStorage: 'seen' once the wish was counted as shown, 'closed' once dismissed.
  storageKey: 'zs.ny2027',
}

// The window as instants: India has no daylight saving, so IST midnight is always +05:30.
export const NEW_YEAR_START = Date.parse(`${NEW_YEAR.from}T00:00:00+05:30`)
export const NEW_YEAR_END = Date.parse(`${NEW_YEAR.until}T00:00:00+05:30`) + 86400000 // exclusive

/** Whether the wish shows at `now` (India-time day within from..until). */
export function newYearActive(now = Date.now()) {
  const day = siteDayKey(now)
  return NEW_YEAR.from <= day && day <= NEW_YEAR.until
}

/**
 * Whether the wish is off at `now` for a visitor whose stored value (NEW_YEAR.storageKey) is
 * `stored`: the clock is outside the window, or they closed it. Used by NewYearWish on
 * client-side navigation (React never runs an inline script there) and written out in the
 * inline script below for full page loads.
 */
export function newYearOff(now, stored) {
  return now < NEW_YEAR_START || now >= NEW_YEAR_END || stored === 'closed'
}

// Runs inline before the wish paints (like components/kit/MySignScript.js): marks <html>
// with data-ny-off when newYearOff() holds, and CSS hides it, so a stale page never shows it
// and nothing moves once React starts. It also marks data-mysign (as MySignScript does, which
// runs later, below the badge): the CSS keeps the badge for returning visitors, whose pill
// takes its place after hydration, so the wish must know before the badge paints.
// tests/unit/newYear.test.mjs checks that it agrees with newYearOff().
export const NEW_YEAR_SCRIPT = `(function(){var d=document.documentElement,n=Date.now(),s=null;try{s=localStorage.getItem('${NEW_YEAR.storageKey}');if(localStorage.getItem('zs.mySign'))d.setAttribute('data-mysign','1')}catch(e){}if(n<${NEW_YEAR_START}||n>=${NEW_YEAR_END}||s==='closed')d.setAttribute('data-ny-off','')})()`
