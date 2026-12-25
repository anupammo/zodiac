// SERVER ONLY (imports astronomy-engine through lib/astro). Never import this from a
// client component: pages pass its small JSON output down as props instead. The
// build check in the kit test greps the client chunks for it.
//
// Compact sky facts for the sign kit's monthly and yearly do's and don'ts: tropical
// sign positions (the same zodiac as the public sign pages), sign changes, retrograde
// windows and eclipses. Dates are YYYY-MM-DD in India time (the site day, as the
// WhatsApp daily post). Memoised per process: ISR re-renders hourly, and a full-year
// scan takes about a tenth of a second.
import { yearShown } from '@/lib/siteDay'
import { tropical, speed, eclipses as findEclipses, localDate, dateKey } from '@/lib/astro'

const DAY = 86400000
const TZ = 'Asia/Kolkata'
const BODIES = ['Sun', 'Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn']
const RETRO = ['Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn']
const signOf = (body, date) => Math.floor(tropical(body, date) / 30) % 12
const keyOf = (ms) => dateKey(localDate(ms, TZ))
// 12:00 India time on a calendar day.
const noonIst = (y, m, d) => Date.UTC(y, m - 1, d, 6, 30)

const years = new Map()

// From a retrograde day, step one day at a time (dir -1 or +1) to the last retrograde day.
function walk(body, t, dir) {
  let last = t
  for (let i = 1; i < 250; i++) {
    const u = t + dir * i * DAY
    if (speed(body, new Date(u)) >= 0) break
    last = u
  }
  return keyOf(last)
}

/** Facts for a whole calendar year (see monthFacts for the month slice). */
export function yearFacts(year) {
  year = Number(year)
  if (years.has(year)) return years.get(year)
  const pad = 45
  const start = noonIst(year, 1, 1) - pad * DAY
  const n = Math.round((noonIst(year, 12, 31) - noonIst(year, 1, 1)) / DAY) + 1 + 2 * pad
  const days = []
  for (let i = 0; i < n; i++) {
    const t = start + i * DAY
    const date = new Date(t)
    const row = { key: keyOf(t), sign: {}, retro: {} }
    for (const b of BODIES) row.sign[b] = signOf(b, date)
    for (const b of RETRO) row.retro[b] = speed(b, date) < 0
    days.push(row)
  }
  const inYear = (k) => k.startsWith(`${year}-`)

  const ingresses = []
  for (let i = 1; i < days.length; i++) {
    for (const b of BODIES) {
      if (days[i].sign[b] !== days[i - 1].sign[b] && inYear(days[i].key)) ingresses.push({ name: b, to: days[i].sign[b], date: days[i].key })
    }
  }
  const segments = (b) => {
    const out = []
    for (const r of days) {
      if (!inYear(r.key)) continue
      const last = out[out.length - 1]
      if (last && last.sign === r.sign[b]) last.to = r.key
      else out.push({ sign: r.sign[b], from: r.key, to: r.key })
    }
    return out
  }
  const retro = []
  const stations = []
  for (const b of RETRO) {
    let open = null
    for (let i = 0; i < days.length; i++) {
      const r = days[i]
      if (r.retro[b] && !open) { open = { body: b, from: r.key, to: r.key, sign: r.sign[b], i } }
      else if (r.retro[b]) open.to = r.key
      if (open && (!r.retro[b] || i === days.length - 1)) {
        // A window still open at either end of the scan (Jupiter and Saturn stay retrograde
        // for four months or more) is followed day by day to its real station.
        if (open.i === 0) open.from = walk(b, start, -1)
        if (r.retro[b]) open.to = walk(b, start + i * DAY, 1)
        if (open.to >= `${year}-01-01` && open.from <= `${year}-12-31`) {
          retro.push({ body: b, from: open.from, to: open.to, sign: open.sign })
          if (inYear(open.from)) stations.push({ body: b, type: 'retro', date: open.from })
          if (inYear(open.to)) stations.push({ body: b, type: 'direct', date: open.to })
        }
        open = null
      }
    }
  }
  retro.sort((a, b) => (a.from < b.from ? -1 : 1))
  stations.sort((a, b) => (a.date < b.date ? -1 : 1))

  const ecl = findEclipses(new Date(noonIst(year, 1, 1) - DAY), 368)
    .map((e) => ({ type: e.type, kind: e.kind, date: keyOf(e.date.getTime()), sign: signOf(e.type === 'solar' ? 'Sun' : 'Moon', e.date) }))
    .filter((e) => inYear(e.date))

  const sunByMonth = Array.from({ length: 12 }, (_, m) => signOf('Sun', new Date(noonIst(year, m + 1, 15))))
  const facts = {
    year, jupiter: segments('Jupiter'), saturn: segments('Saturn'), retro, stations, eclipses: ecl, sunByMonth,
    // Kept for monthFacts (not sent to the browser with the year).
    _days: days.filter((r) => inYear(r.key)).map((r) => ({ key: r.key, sign: r.sign })), _ingresses: ingresses,
  }
  years.set(year, facts)
  return facts
}

const months = new Map()
/** Facts for 'YYYY-MM': mid-month signs, sign changes, retro windows, stations and eclipses in the month. */
export function monthFacts(monthKey) {
  if (months.has(monthKey)) return months.get(monthKey)
  const [y] = monthKey.split('-').map(Number)
  const yf = yearFacts(y)
  const inMonth = (k) => k.startsWith(`${monthKey}-`)
  const first = `${monthKey}-01`, last = `${monthKey}-31`
  const mid = yf._days.find((r) => r.key === `${monthKey}-15`).sign
  const facts = {
    month: monthKey,
    mid: { ...mid },
    ingresses: yf._ingresses.filter((e) => inMonth(e.date)),
    retro: yf.retro.filter((w) => w.to >= first && w.from <= last),
    stations: yf.stations.filter((s) => inMonth(s.date)),
    eclipses: yf.eclipses.filter((e) => inMonth(e.date)),
  }
  months.set(monthKey, facts)
  return facts
}

/**
 * What the browser needs to compose any day from dayKey − 1 to dayKey + 1: those months
 * and years, plus the coming year in December (the year section looks ahead then).
 */
export function factsAround(dayKey) {
  const [y, m, d] = dayKey.split('-').map(Number)
  const out = { months: {}, years: {} }
  for (const off of [-1, 0, 1]) {
    const k = new Date(Date.UTC(y, m - 1, d + off)).toISOString().slice(0, 10)
    const mk = k.slice(0, 7)
    if (!out.months[mk]) out.months[mk] = monthFacts(mk)
    const yk = k.slice(0, 4)
    if (!out.years[yk]) { const { _days, _ingresses, ...pub } = yearFacts(yk); out.years[yk] = pub }
    const shown = String(yearShown(k))
    if (!out.years[shown]) { const { _days, _ingresses, ...pub } = yearFacts(shown); out.years[shown] = pub }
  }
  return out
}

export { siteDayKey } from '@/lib/siteDay'
