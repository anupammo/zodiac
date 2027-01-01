// Pages whose server-rendered content follows the site day (India time, lib/siteDay.js) expire
// at the next India-time midnight. Re-rendering them every hour used most of the hosting plan's
// CPU for the same result 23 times out of 24.
//
// A page's `export const revalidate` has to be a fixed number, but Next.js lowers it to the
// shortest `revalidate` of the cached reads made while rendering. So each of these pages makes
// one tiny cached read that lasts until midnight. An expired page is still served while its
// replacement renders, as before (components/kit/DayFresh.js covers that one view).
//
// Not revalidatePath() from the push cron: that drops the stored page, and with
// dynamicParams = false Next.js 15 then answers 404 for /hi/… and /bn/….
import { unstable_cache } from 'next/cache'

const DAY_S = 86400
const IST_S = 5.5 * 3600 // no daylight saving
/** A little after midnight, so a fast clock never renders the old day again for a whole day. */
export const SLACK_S = 30

/** Seconds from `now` until just after the next India-time midnight: always 31 to 86430. */
export function secondsToNewDay(now = Date.now()) {
  const sinceMidnight = Math.floor(now / 1000 + IST_S) % DAY_S
  return DAY_S - sinceMidnight + SLACK_S
}

/** Call once while rendering a page that shows "today": the stored page then expires at midnight. */
export async function expireAtMidnight() {
  await unstable_cache(async () => 1, ['site-day'], { revalidate: secondsToNewDay() })()
}
