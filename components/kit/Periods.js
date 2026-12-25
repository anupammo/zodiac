// Today / this month / this year blocks for a sun sign, from lib/kit/compose.js output.
// Shared (no 'use client'): the sign page renders them on the server, the horoscope
// view in the browser for the visitor's own date.
import { useTranslations, useLocale } from 'next-intl'
import DayLuck from './DayLuck'
import DoDont from './DoDont'
import { useKitFmt } from './fmt'

function useFactText() {
  const k = useTranslations('kit')
  const c = useTranslations('cosmic')
  const terms = useTranslations('terms')
  const f = useKitFmt()
  const planet = (p) => terms(`planets.${p}`)
  return (x) => {
    if (x.type === 'house') return k('inHouse', { planet: planet(x.planet), sign: f.signName(x.sign), ord: c(`houseOrd.${x.house}`), area: c(`houseArea.${x.house}`) })
    if (x.type === 'ingress') return k('ingressOn', { date: f.date(x.date), planet: planet(x.planet), sign: f.signName(x.sign) })
    if (x.type === 'retro') return k('retroWindow', { planet: planet(x.planet), from: f.date(x.from), to: f.date(x.to) })
    return k('eclipseOn', { date: f.date(x.date), kind: k(`eclipseKind.${x.kind}`), type: k(`eclipseType.${x.etype}`), ord: k(`ordObl.${x.house}`), area: c(`houseArea.${x.house}`) })
  }
}

/** The Moon line of a day: "Today the Moon lights up your house of …. Wear a touch of red …". */
export function DayFocus({ day }) {
  const k = useTranslations('kit')
  const c = useTranslations('cosmic')
  const locale = useLocale()
  const color = c(`colors.${day.luck.color}`)
  return (
    <p className="kit-focus">
      <i className="fas fa-moon me-2" aria-hidden="true" />
      {k('dayFocus', { house: k(`moonHouse.${day.moonHouse}`), color: locale === 'en' ? color.toLowerCase() : color })}
      {day.moonHouse === 8 && <> {k('moonDayNote')}</>}
      {day.eclipse && <> {k('eclipseToday')}</>}
    </p>
  )
}

export function DayBlock({ day, level = 3, luck = true }) {
  if (!day) return null
  return (
    <div className="kit-period">
      {luck && <DayLuck luck={day.luck} />}
      <DayFocus day={day} />
      <DoDont data={day} level={level} />
    </div>
  )
}

export function MonthBlock({ month, level = 3 }) {
  const k = useTranslations('kit')
  const text = useFactText()
  if (!month) return null
  const H = `h${level}`
  return (
    <div className="kit-period">
      <p className="kit-focus"><span className="kit-focus-label">{k('focus')}:</span> {month.focus}</p>
      <DoDont data={month} level={level} />
      <div className="kit-facts mt-3">
        <H className="kit-sub">{k('inSky')}</H>
        {month.sky ? (
          <ul className="kit-fact-list">{month.facts.map((x, i) => <li key={i}>{text(x)}</li>)}</ul>
        ) : <p className="kit-note mb-0">{k('skyLater')}</p>}
      </div>
    </div>
  )
}

export function YearBlock({ year, level = 3 }) {
  const k = useTranslations('kit')
  const terms = useTranslations('terms')
  const f = useKitFmt()
  const text = useFactText()
  if (!year) return null
  const H = `h${level}`
  // Anything already over (this year's section, before 1 December) is greyed and labelled.
  const now = year.today || ''
  const passed = (end) => (end && end < now ? <span className="kit-passed">{k('passed')}</span> : null)
  const cls = (end) => (end && end < now ? 'is-passed' : undefined)
  const segs = (list) => list.map((s, i) => (
    <div key={i} className={[i ? 'mt-2' : '', cls(s.to)].filter(Boolean).join(' ') || undefined}>
      <div className="kit-seg">{k('inSignDates', { planet: terms(`planets.${s.planet}`), sign: f.signName(s.sign), from: f.date(s.from), to: f.date(s.to) })}{passed(s.to)}</div>
      <p className="mb-0">{s.text}</p>
    </div>
  ))
  const monthEnd = (m) => `${year.year}-${String(m + 1).padStart(2, '0')}-31`
  const months = (list) => (list.length ? <div className="kit-months">{list.map((m) => <span key={m} className={`badge-cosmic ${cls(monthEnd(m)) || ''}`}>{f.month(m)}{passed(monthEnd(m)) && <span className="visually-hidden"> ({k('passed')})</span>}</span>)}</div> : <p className="kit-note mb-0">{k('noMonths')}</p>)
  return (
    <div className="kit-period">
      {year.ahead && <p className="kit-note mb-3"><i className="fas fa-forward me-1" aria-hidden="true" />{k('yearAhead')}</p>}
      {year.sky ? (
        <div className="row g-3 mb-3">
          <div className="col-md-6"><div className="kit-list-card h-100"><H className="kit-sub"><i className="fas fa-seedling me-2" aria-hidden="true" />{k('luckyArea')}</H>{segs(year.lucky)}</div></div>
          <div className="col-md-6"><div className="kit-list-card h-100"><H className="kit-sub"><i className="fas fa-cubes-stacked me-2" aria-hidden="true" />{k('buildArea')}</H>{segs(year.build)}</div></div>
          <div className="col-md-6"><div className="kit-list-card h-100"><H className="kit-sub"><i className="fas fa-rotate-left me-2" aria-hidden="true" />{k('reviewWindows')}</H>
            <ul className="kit-fact-list">{year.review.map((x, i) => <li key={i} className={cls(x.to)}>{text({ type: 'retro', ...x })}{passed(x.to)}</li>)}</ul>
            <p className="kit-note mb-0">{k('reviewHint')}</p></div></div>
          <div className="col-md-6"><div className="kit-list-card h-100"><H className="kit-sub"><i className="fas fa-circle-half-stroke me-2" aria-hidden="true" />{k('eclipses')}</H>
            {year.eclipses.length ? <ul className="kit-fact-list">{year.eclipses.map((e, i) => <li key={i} className={cls(e.date)}>{text({ ...e, etype: e.type, type: 'eclipse' })}{passed(e.date)}</li>)}</ul> : <p className="kit-note mb-0">{k('noEclipses')}</p>}</div></div>
          <div className="col-md-6"><div className="kit-list-card h-100"><H className="kit-sub"><i className="fas fa-bolt me-2" aria-hidden="true" />{k('powerMonths')}</H>{months(year.powerMonths)}</div></div>
          <div className="col-md-6"><div className="kit-list-card h-100"><H className="kit-sub"><i className="fas fa-feather me-2" aria-hidden="true" />{k('carefulMonths')}</H>{months(year.carefulMonths)}</div></div>
        </div>
      ) : <p className="kit-note">{k('skyLater')}</p>}
      <DoDont data={year} level={level} />
    </div>
  )
}
