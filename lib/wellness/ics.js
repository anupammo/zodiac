// Builds an .ics calendar file with daily repeating reminders.
// Calendar apps (Google, Apple, Outlook) deliver these reliably on every device,
// which a website cannot do on its own without a push server.

const esc = (s) => String(s).replace(/\\/g, '\\\\').replace(/;/g, '\;').replace(/,/g, '\\,').replace(/\n/g, '\\n')

export function buildIcs(reminders, { url, now = new Date() }) {
  const p = (n) => String(n).padStart(2, '0')
  const date = `${now.getFullYear()}${p(now.getMonth() + 1)}${p(now.getDate())}`
  const stamp = now.toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z')
  const events = reminders.map((r, i) => {
    const [hh, mm] = r.time.split(':')
    return [
      'BEGIN:VEVENT',
      `UID:zodiacsign-${r.id}-${i}@zodiacsign`,
      `DTSTAMP:${stamp}`,
      `DTSTART:${date}T${hh}${mm}00`,
      'DURATION:PT10M',
      'RRULE:FREQ=DAILY',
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
// an evening streak check, and an optional wind-down. Each message is
// personalised on the phone from that day's progress (see worker/index.js).
export const DEFAULT_REMINDERS = [
  { id: 'morning', time: '08:00', on: true },
  { id: 'water', time: '11:00', on: true },
  { id: 'meal', time: '13:00', on: true },
  { id: 'water2', time: '15:30', on: true },
  { id: 'move', time: '17:30', on: true },
  { id: 'log', time: '20:30', on: true },
  { id: 'winddown', time: '21:30', on: false },
]
