// Morning reminder time helpers, shared by Today's soft ask (components/wellness/PushAsk.js)
// and the sign reminder panel (components/kit/SignReminderPanel.js). Tiny: Intl only.
import { intlLocale, timeOptions } from '@/i18n/routing'

const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/
// A morning notification's picker stays in the morning (the same range as the timing hint).
export const MORNING_MIN = '05:00'
export const MORNING_MAX = '11:00'
export const morningTime = (v) => TIME_RE.test(v || '') && v >= MORNING_MIN && v <= MORNING_MAX

/** 'HH:MM' as the language writes a clock time ("7:30 am", "सुबह 7:30"). */
export function clockLabel(locale, hhmm) {
  const [h, m] = hhmm.split(':').map(Number)
  return new Intl.DateTimeFormat(intlLocale(locale), timeOptions(locale)).format(new Date(2000, 0, 1, h, m))
}
