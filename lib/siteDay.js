// The site day: today's date in India time (YYYY-MM-DD). Every "today" surface uses it
// (sign pages, the horoscope page, the home card, the WhatsApp daily post, the morning
// push), so everyone sees the same reading, colour and number on the same day.
// Light (Intl only), safe on the server and in the browser.
export const SITE_TZ = 'Asia/Kolkata'
let fmt
export function siteDayKey(now = Date.now()) {
  fmt ||= new Intl.DateTimeFormat('en-CA', { timeZone: SITE_TZ, year: 'numeric', month: '2-digit', day: '2-digit' })
  return fmt.format(new Date(now))
}

/** A Date at local noon of a day key: its local getters give back the key (for lib/dailyHoroscope). */
export const noonOf = (key) => new Date(`${key}T12:00:00`)

/** The year the "year" section shows on a day: from 1 December, the coming year. */
export const yearShown = (key) => Number(key.slice(0, 4)) + (key.slice(5, 7) === '12' ? 1 : 0)
