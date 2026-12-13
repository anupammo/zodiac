'use client'
import { useEffect, useMemo, useState } from 'react'
import { useTranslations } from 'next-intl'
import { Link } from '@/i18n/navigation'
import { panchang, addDays, parseKey, dateKey } from '@/lib/astro'
import { track } from '@/lib/analytics'
import { usePlace, usePlaceName, useAstroFormat, todayAt, PlacePicker, MoonIcon } from './common'
import SkyAlerts, { useSky, eventText } from './SkyAlerts'

function names(t, p) {
  const tithiName = t(`names.tithi.${p.tithi.number === 15 ? (p.tithi.paksha === 'shukla' ? 14 : 15) : p.tithi.number - 1}`)
  const month = t(`names.month.${p.month.index}`)
  return {
    tithi: tithiName,
    paksha: t(p.tithi.paksha),
    nakshatra: t(`names.nakshatra.${p.nakshatra.index}`),
    yoga: t(`names.yoga.${p.yoga.index}`),
    karana: t(`names.karana.${p.karana.index}`),
    vara: t(`names.vara.${p.weekday}`),
    month: p.month.adhik ? t('adhik', { month }) : month,
    moonSign: t(`rashi.${p.moonSign}`),
    sunSign: t(`rashi.${p.sunSign}`),
  }
}

/** Compact card for the Today screen. */
export function PanchangCard({ member }) {
  const t = useTranslations('astro')
  const { place } = usePlace(null, member)
  const placeName = usePlaceName()
  const [key, setKey] = useState(null)
  useEffect(() => { setKey(todayAt(place)) }, [place])
  const p = useMemo(() => (key ? panchang(key, place) : null), [key, place])
  const f = useAstroFormat(place.tz)
  const sky = useSky(place, 30)
  if (!p) return null
  const n = names(t, p)
  const next = sky?.events[0]
  return (
    <section className="col-lg-6" aria-labelledby="pc-title">
      <div className="glass p-3 p-md-4 h-100 panchang-card">
        <div className="d-flex align-items-center gap-3 mb-2">
          <MoonIcon phase={p.moon.phase} size={52} label={t('lit', { pct: Math.round(p.moon.illumination * 100) })} />
          <div className="flex-grow-1">
            <h2 id="pc-title" className="app-section-title m-0">{t('panchangTitle')}</h2>
            <span className="muted small">{n.vara} · {placeName(place)}</span>
          </div>
        </div>
        <dl className="panchang-grid">
          <div><dt>{t('tithi')}</dt><dd>{n.paksha} {n.tithi}<small>{t('until', { time: f.timeFrom(p.tithi.end, key) })}</small></dd></div>
          <div><dt>{t('nakshatra')}</dt><dd>{n.nakshatra}<small>{t('until', { time: f.timeFrom(p.nakshatra.end, key) })}</small></dd></div>
          <div><dt>{t('sunrise')} / {t('sunset')}</dt><dd>{f.time(p.sunrise)} / {f.time(p.sunset)}</dd></div>
          <div className="avoid"><dt>{t('rahuKaal')}</dt><dd>{f.range(p.rahuKaal)}</dd></div>
        </dl>
        {next && (
          <p className="small sky-next mb-3"><i className="fas fa-star-and-crescent me-2" aria-hidden="true" />
            <strong>{eventText(t, next)}</strong> · {f.date(next.date)} ({t('inDays', { days: Math.max(0, Math.round((next.date - Date.now()) / 86400000)) })})
          </p>
        )}
        <Link href="/panchang" className="btn btn-cosmic btn-sm px-4" onClick={() => track('panchang_open', 'today')}>
          <i className="fas fa-om me-2" aria-hidden="true" />{t('openPanchang')}
        </Link>
      </div>
    </section>
  )
}

/** Full Panchang for the public page. `initialKey` / `initialCity` come from the server so the first render matches. */
export default function PanchangView({ initialKey, initialCity }) {
  const t = useTranslations('astro')
  const { place, setPlace, locate, status } = usePlace(initialCity)
  const placeName = usePlaceName()
  const [key, setKey] = useState(initialKey)
  const [today, setToday] = useState(initialKey)
  useEffect(() => {
    // Follow the device's place and date once mounted (the server used a default).
    const tk = todayAt(place)
    setToday(tk)
    setKey((k) => (k === initialKey ? tk : k))
    // ?date=YYYY-MM-DD deep links
    const q = new URLSearchParams(window.location.search).get('date')
    if (parseKey(q)) setKey(q)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [place])
  const p = useMemo(() => panchang(key, place), [key, place])
  const f = useAstroFormat(place.tz)
  const n = names(t, p)
  const go = (days) => setKey((k) => dateKey(addDays(parseKey(k), days)))

  const rows = [
    ['vara', n.vara, null],
    ['tithi', `${n.paksha} ${n.tithi}`, p.tithi.end],
    ['nakshatra', t('padaValue', { nak: n.nakshatra, pada: p.nakshatra.pada }), p.nakshatra.end],
    ['yoga', n.yoga, p.yoga.end],
    ['karana', n.karana, p.karana.end],
    ['month', n.month, null],
    ['moonSign', n.moonSign, null],
    ['sunSign', n.sunSign, null],
  ]
  const timings = [
    ['abhijit', p.abhijit, 'good'],
    ['rahuKaal', p.rahuKaal, 'avoid'],
    ['yamaganda', p.yamaganda, 'avoid'],
    ['gulika', p.gulika, 'avoid'],
  ].filter(([, r]) => r)

  return (
    <div className="panchang-view">
      <div className="glass p-3 p-md-4 mb-3">
        <div className="d-flex flex-wrap align-items-center justify-content-between gap-2">
          <div className="date-nav" role="group" aria-label={t('date')}>
            <button type="button" className="btn btn-outline-light btn-sm" onClick={() => go(-1)} aria-label={t('prevDay')}><i className="fas fa-chevron-left" aria-hidden="true" /></button>
            <label className="visually-hidden" htmlFor="p-date">{t('date')}</label>
            <input id="p-date" type="date" className="form-control form-control-sm" value={key} onChange={(e) => parseKey(e.target.value) && setKey(e.target.value)} />
            <button type="button" className="btn btn-outline-light btn-sm" onClick={() => go(1)} aria-label={t('nextDay')}><i className="fas fa-chevron-right" aria-hidden="true" /></button>
            {key !== today && <button type="button" className="btn btn-gold btn-sm" style={{ color: '#1a0533' }} onClick={() => setKey(today)}>{t('today')}</button>}
          </div>
          <PlacePicker place={place} setPlace={setPlace} locate={locate} status={status} />
        </div>
        <p className="muted small mt-2 mb-0">{t('timesFor', { place: placeName(place), tz: place.tz })} · {t('locationHelp')}</p>
      </div>

      <div className="row g-3">
        <section className="col-lg-7" aria-labelledby="p-main">
          <div className="glass p-3 p-md-4 h-100">
            <h2 id="p-main" className="app-section-title">{f.longDate(key)}</h2>
            <dl className="panchang-table">
              {rows.map(([k, v, end]) => (
                <div key={k}><dt>{t(k)}</dt><dd>{v}{end && <small>{t('until', { time: f.timeFrom(end, key) })}</small>}</dd></div>
              ))}
            </dl>
          </div>
        </section>
        <section className="col-lg-5" aria-labelledby="p-sun">
          <div className="glass p-3 p-md-4 h-100">
            <h2 id="p-sun" className="app-section-title">{t('sunMoon')}</h2>
            <div className="d-flex align-items-center gap-3 mb-3">
              <MoonIcon phase={p.moon.phase} size={84} label={t('lit', { pct: Math.round(p.moon.illumination * 100) })} />
              <div>
                <strong className="d-block">{t('lit', { pct: Math.round(p.moon.illumination * 100) })}</strong>
                <span className="muted small d-block">{p.moon.waxing ? t('waxing') : t('waning')}</span>
                <span className="small d-block">{t('nextFull')}: {f.date(p.moon.nextFull)}</span>
                <span className="small d-block">{t('nextNew')}: {f.date(p.moon.nextNew)}</span>
              </div>
            </div>
            <dl className="panchang-table">
              <div><dt>{t('sunrise')}</dt><dd>{f.time(p.sunrise)}</dd></div>
              <div><dt>{t('sunset')}</dt><dd>{f.time(p.sunset)}</dd></div>
              <div><dt>{t('moonrise')}</dt><dd>{f.time(p.moonrise)}</dd></div>
              <div><dt>{t('moonset')}</dt><dd>{f.time(p.moonset)}</dd></div>
            </dl>
          </div>
        </section>
        <section className="col-12" aria-labelledby="p-times">
          <div className="glass p-3 p-md-4">
            <h2 id="p-times" className="app-section-title">{t('timings')}</h2>
            <ul className="timing-list">
              {timings.map(([k, r, kind]) => (
                <li key={k} className={kind}>
                  <strong>{t(k)}</strong>
                  <span className="time">{f.range(r)}</span>
                  <small className="muted">{kind === 'good' ? t('auspicious') : t('avoid')}</small>
                </li>
              ))}
            </ul>
          </div>
        </section>
        <SkyAlerts place={place} />
      </div>
      <p className="muted small mt-3 mb-0"><i className="fas fa-circle-info me-2" aria-hidden="true" />{t('method')}</p>
    </div>
  )
}
