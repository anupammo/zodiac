// Builds an .ics calendar file with daily repeating reminders.
// Calendar apps (Google, Apple, Outlook) deliver these reliably on every device,
// which a website cannot do on its own without a push server.

const esc = (s) => String(s).replace(/\\/g, '\\\\').replace(/;/g, '\;').replace(/,/g, '\\,').replace(/\n/g, '\\n')

export function buildIcs(reminders, { url, now = new Date() }) {
  const p = (n) => String(n).padStart(2, '0')
  const date = `${now.getFullYear()}${p(now.getMonth() + 1)}${p(now.getDate())}`
  const stamp = now.toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z')
  // The weekly recap lands on Sundays; everything else repeats daily.
  const sunday = new Date(now.getFullYear(), now.getMonth(), now.getDate() + ((7 - now.getDay()) % 7))
  const sundayDate = `${sunday.getFullYear()}${p(sunday.getMonth() + 1)}${p(sunday.getDate())}`
  const events = reminders.filter((r) => !r.pushOnly).map((r, i) => {
    const [hh, mm] = r.time.split(':')
    const weekly = r.id === 'recap'
    return [
      'BEGIN:VEVENT',
      `UID:zodiacsign-${r.id}-${i}@zodiacsign`,
      `DTSTAMP:${stamp}`,
      `DTSTART:${weekly ? sundayDate : date}T${hh}${mm}00`,
      'DURATION:PT10M',
      weekly ? 'RRULE:FREQ=WEEKLY;BYDAY=SU' : 'RRULE:FREQ=DAILY',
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

// A day-long loop: morning ritual, two water moments, lunch, movement,
// an evening streak check, an optional wind-down and a Sunday weekly recap. Each message is
// personalised on the phone from that day's progress (see worker/index.js).
export const DEFAULT_REMINDERS = [
  { id: 'morning', time: '08:00', on: true },
  { id: 'water', time: '11:00', on: true },
  { id: 'meal', time: '13:00', on: true },
  { id: 'water2', time: '15:30', on: true },
  { id: 'move', time: '17:30', on: true },
  { id: 'log', time: '20:30', on: true },
  { id: 'winddown', time: '21:30', on: false },
  { id: 'recap', time: '19:00', on: true, weekly: true },
  // Sky alerts: sent only on days with a retrograde station or an eclipse (push only, not in the calendar file).
  { id: 'sky', time: '08:15', on: true, pushOnly: true },
]

// Quiet hours: no notifications inside this window (it may cross midnight).
export const DEFAULT_QUIET = { on: true, start: '22:00', end: '07:00' }
