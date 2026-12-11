// Timezone maths for reminders: "08:00 every day in <IANA zone>" -> next UTC instant.
// Pure functions (no Node-only APIs), unit-tested in isolation.

export const REMINDER_KINDS = ['morning', 'water', 'meal', 'water2', 'move', 'log', 'winddown']
export const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/

export function isValidTimeZone(tz) {
  if (typeof tz !== 'string' || tz.length > 64) return false
  try { new Intl.DateTimeFormat('en-US', { timeZone: tz }); return true } catch { return false }
}

// Wall-clock parts of instant `ms` in `tz`.
function partsIn(ms, tz) {
  const f = new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' })
  const p = Object.fromEntries(f.formatToParts(new Date(ms)).map((x) => [x.type, x.value]))
  return { y: +p.year, m: +p.month, d: +p.day, h: +p.hour, min: +p.minute, s: +p.second }
}

// Offset of `tz` from UTC at instant `ms`, in ms.
function offsetAt(ms, tz) {
  const p = partsIn(ms, tz)
  return Date.UTC(p.y, p.m - 1, p.d, p.h, p.min, p.s) - Math.floor(ms / 1000) * 1000
}

// UTC instant for a wall-clock time in `tz` (handles DST by re-checking the offset).
export function zonedToUtc(y, m, d, h, min, tz) {
  const guess = Date.UTC(y, m - 1, d, h, min)
  let t = guess - offsetAt(guess, tz)
  t = guess - offsetAt(t, tz)
  return t
}

/** Next occurrence of local `HH:MM` in `tz` strictly after `afterMs`. Returns a Date. */
export function nextOccurrence(localTime, tz, afterMs = Date.now()) {
  const [h, min] = localTime.split(':').map(Number)
  const today = partsIn(afterMs, tz)
  for (let add = 0; add < 3; add++) {
    const day = new Date(Date.UTC(today.y, today.m - 1, today.d + add))
    const t = zonedToUtc(day.getUTCFullYear(), day.getUTCMonth() + 1, day.getUTCDate(), h, min, tz)
    if (t > afterMs) return new Date(t)
  }
  return new Date(afterMs + 86400000)
}
