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

// A day of rituals: morning guidance (lucky colour and number), an evening mantra,
// a night check-in, the Monday week ahead and the Sunday recap. Each message is
// personalised on the phone from that day's progress (see worker/index.js).
export const DEFAULT_REMINDERS = [
  { id: 'morning', time: '07:30', on: true },
  { id: 'mantra', time: '18:30', on: true },
  { id: 'log', time: '21:00', on: true },
  { id: 'week', time: '08:00', on: true, weekly: 'mon' },
  { id: 'recap', time: '19:00', on: true, weekly: 'sun' },
  // Sky alerts: sent only on days with a retrograde station or an eclipse (push only, not in the calendar file).
  { id: 'sky', time: '08:15', on: true, pushOnly: true },
]

// Quiet hours: no notifications inside this window (it may cross midnight).
export const DEFAULT_QUIET = { on: true, start: '22:00', end: '07:00' }
