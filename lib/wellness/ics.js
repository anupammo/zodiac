// Builds an .ics calendar file with daily repeating reminders.
// Calendar apps (Google, Apple, Outlook) deliver these reliably on every device,
// which a website cannot do on its own without a push server.

const esc = (s) => String(s).replace(/\\/g, '\\\\').replace(/;/g, '\;').replace(/,/g, '\\,').replace(/\n/g, '\\n')

export function buildIcs(reminders, { url, now = new Date() }) {
  const p = (n) => String(n).padStart(2, '0')
  const date = `${now.getFullYear()}${p(now.getMonth() + 1)}${p(now.getDate())}`
  const stamp = now.toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z')
  // Weekly reminders land on their weekday (recap on Sunday, week ahead on Monday); the rest repeat daily.
  const nextDow = (dow) => { const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + ((dow - now.getDay() + 7) % 7)); return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}` }
  const WEEKLY_DOW = { recap: [0, 'SU'], week: [1, 'MO'] }
  const events = reminders.filter((r) => !r.pushOnly).map((r, i) => {
    const [hh, mm] = r.time.split(':')
    const weekly = WEEKLY_DOW[r.id]
    return [
      'BEGIN:VEVENT',
      `UID:zodiacsign-${r.id}-${i}@zodiacsign`,
      `DTSTAMP:${stamp}`,
      `DTSTART:${weekly ? nextDow(weekly[0]) : date}T${hh}${mm}00`,
      'DURATION:PT10M',
      weekly ? `RRULE:FREQ=WEEKLY;BYDAY=${weekly[1]}` : 'RRULE:FREQ=DAILY',
      `SUMMARY:${esc(r.title)}`,
      `DESCRIPTION:${esc(`${r.body}\n${url}`)}`,
      `URL:${url}`,
      'TRANSP:TRANSPARENT',
      'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${esc(r.title)}`, 'TRIGGER:PT0M', 'END:VALARM',
      'END:VEVENT',
    ].join('\r\n')
  })
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//ZodiacSign//Daily reminders//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'X-WR-CALNAME:ZodiacSign', ...events, 'END:VCALENDAR'].join('\r\n') + '\r\n'
}

// A day of rituals: morning guidance (lucky colour and number), the Monday week ahead
// and sky alerts are on for new people; the evening mantra, night check-in and Sunday
// recap are opt-in, so a new device gets at most one notification on most days.
// People who saved their choices keep them exactly (see withDefaults in TodayView).
// Each message is personalised on the phone from that day's progress (see worker/index.js).
export const DEFAULT_REMINDERS = [
  { id: 'morning', time: '07:30', on: true },
  { id: 'mantra', time: '18:30', on: false },
  { id: 'log', time: '21:00', on: false },
  { id: 'week', time: '08:00', on: true, weekly: 'mon' },
  { id: 'recap', time: '19:00', on: false, weekly: 'sun' },
  // Sky alerts: sent only on event days (stations, eclipses, Ekadashi, Purnima, Amavasya, Sankranti); push only, not in the calendar file.
  { id: 'sky', time: '08:15', on: true, pushOnly: true },
]

/**
 * Saved reminders plus any kinds added since (e.g. the weekly recap), in default order.
 * Only the person's choices (on/off, time) carry over, exactly; labels and schedules
 * come from the defaults. Kinds never saved take today's defaults.
 */
export function withDefaults(saved) {
  if (!Array.isArray(saved)) return DEFAULT_REMINDERS
  return DEFAULT_REMINDERS.map((d) => { const s = saved.find((r) => r?.id === d.id); return s ? { ...d, on: Boolean(s.on), time: s.time || d.time } : d })
}

// Quiet hours: no notifications inside this window (it may cross midnight).
export const DEFAULT_QUIET = { on: true, start: '22:00', end: '07:00' }
