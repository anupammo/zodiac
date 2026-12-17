'use client'
import { useEffect, useMemo, useState } from 'react'
import { useLocale, useTranslations } from 'next-intl'
import { kundli, currentDasha, parseKey } from '@/lib/astro'
import { zonedToUtc } from '@/lib/push/schedule'
import { CITIES, cityById, cityName, cityIdFor, guessCityId } from '@/lib/astro/places'
import { useWellness, actions } from '@/lib/wellness/store'
import { track } from '@/lib/analytics'
import { scrollBehavior } from '@/lib/motion'

const KEY = 'zs.kundli'
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/

// Label centres of the 12 houses in a 300 × 300 North Indian chart (house 1 at the top).
const CENTRES = [[150, 78], [75, 28], [27, 75], [75, 150], [27, 225], [75, 272], [150, 222], [225, 272], [273, 225], [225, 150], [273, 75], [225, 28]]

function ChartSvg({ first, planets, title, t, highlight }) {
  const locale = useLocale()
  const nf = new Intl.NumberFormat(locale)
  const houses = CENTRES.map((_, i) => {
    const sign = (first + i) % 12
    const items = planets.filter((p) => p.sign === sign)
    return { house: i + 1, sign, items }
  })
  const label = (p) => t(`planetShort.${p.name}`) + (p.retro && p.name !== 'Rahu' && p.name !== 'Ketu' ? `(${t('retroShort')})` : '')
  const list = houses.map((h) => t('houseItem', { house: h.house, sign: t(`rashi.${h.sign}`), planets: h.items.length ? `, ${h.items.map((p) => t(`planets.${p.name}`)).join(', ')}` : '' })).join('; ')
  return (
    <figure className="kundli-chart m-0">
      <figcaption className="app-section-title small mb-2">{title}</figcaption>
      <svg viewBox="-4 -4 308 308" role="img" aria-label={t('chartLabel', { list })}>
        <rect x="0" y="0" width="300" height="300" rx="6" className="k-frame" />
        {highlight && <path d="M150 0 L225 75 L150 150 L75 75 Z" className="k-first" />}
        <path d="M0 0 L300 300 M300 0 L0 300 M150 0 L300 150 L150 300 L0 150 Z" className="k-lines" />
        {houses.map((h, i) => {
          const [x, y] = CENTRES[i]
          const lines = []
          for (let j = 0; j < h.items.length; j += 3) lines.push(h.items.slice(j, j + 3).map(label).join(' '))
          const top = y - (lines.length * 11) / 2
          return (
            <g key={h.house} aria-hidden="true">
              <text x={x} y={top - 2} className="k-sign">{nf.format(h.sign + 1)}</text>
              {lines.map((l, k) => <text key={k} x={x} y={top + 11 + k * 12} className="k-planet">{l}</text>)}
            </g>
          )
        })}
      </svg>
    </figure>
  )
}

function useDegree() {
  const locale = useLocale()
  const nf = new Intl.NumberFormat(locale, { minimumIntegerDigits: 2 })
  const n1 = new Intl.NumberFormat(locale)
  return (d) => `${n1.format(Math.floor(d))}°${nf.format(Math.floor((d % 1) * 60))}′`
}

export default function KundliView() {
  const t = useTranslations('astro')
  const locale = useLocale()
  const state = useWellness()
  const deg = useDegree()
  const [form, setForm] = useState({ name: '', date: '', time: '', unknown: false, city: 'delhi', memberId: '' })
  const [birth, setBirth] = useState(null)
  const [saved, setSaved] = useState(false)

  useEffect(() => {
    try {
      const v = JSON.parse(localStorage.getItem(KEY) || 'null')
      if (v?.date) { setForm((f) => ({ ...f, ...v })); setBirth(v); return }
    } catch { /* ignore */ }
    setForm((f) => ({ ...f, city: guessCityId() }))
  }, [])

  const members = state?.members || []
  const fill = (id) => {
    const m = members.find((x) => x.id === id)
    if (!m) { setForm((f) => ({ ...f, memberId: '' })); return }
    setForm({ name: m.name, date: m.dob || '', time: m.birthTime || '', unknown: !m.birthTime, city: m.birthCity || cityIdFor(m) || guessCityId(), memberId: m.id })
    setSaved(false)
  }
  const set = (k) => (e) => { const v = e.target.type === 'checkbox' ? e.target.checked : e.target.value; setForm((f) => ({ ...f, [k]: v })); setSaved(false) }

  const submit = (e) => {
    e.preventDefault()
    if (!parseKey(form.date)) return
    const b = { ...form, time: form.unknown ? '' : form.time }
    setBirth(b)
    try { localStorage.setItem(KEY, JSON.stringify(b)) } catch { /* ignore */ }
    track('kundli_make', b.time ? 'time' : 'notime')
    requestAnimationFrame(() => document.getElementById('k-result')?.scrollIntoView({ behavior: scrollBehavior(), block: 'start' }))
  }

  const chart = useMemo(() => {
    if (!birth) return null
    const d = parseKey(birth.date)
    const city = cityById(birth.city) || cityById('delhi')
    const known = TIME_RE.test(birth.time || '')
    const [h, min] = known ? birth.time.split(':').map(Number) : [12, 0]
    const when = new Date(zonedToUtc(d.y, d.m, d.d, h, min, city.tz))
    return { city, ...kundli({ date: when, lat: city.lat, lon: city.lon, timeKnown: known }) }
  }, [birth])

  const df = new Intl.DateTimeFormat(locale, { month: 'short', year: 'numeric' })
  const now = currentDasha(chart?.dasha || [], new Date())
  const member = members.find((m) => m.id === form.memberId)
  const canSave = Boolean(member && birth && ((member.birthTime || '') !== (birth.time || '') || (member.birthCity || '') !== birth.city))

  return (
    <div className="kundli-view">
      <form className="glass p-3 p-md-4 mb-3" onSubmit={submit}>
        <div className="row g-3">
          {members.length > 0 && (
            <div className="col-12">
              <label htmlFor="k-member">{t('fromFamily')}</label>
              <select id="k-member" className="form-select" value={form.memberId} onChange={(e) => fill(e.target.value)}>
                <option value="">—</option>
                {members.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
              </select>
            </div>
          )}
          <div className="col-md-6">
            <label htmlFor="k-name">{t('name')}</label>
            <input id="k-name" className="form-control" maxLength={40} value={form.name} onChange={set('name')} autoComplete="off" />
          </div>
          <div className="col-md-6">
            <label htmlFor="k-date">{t('birthDate')}</label>
            <input id="k-date" type="date" className="form-control" required min="1900-01-01" max="2100-12-31" value={form.date} onChange={set('date')} />
          </div>
          <div className="col-md-6">
            <label htmlFor="k-time">{t('birthTime')}</label>
            <input id="k-time" type="time" className="form-control" value={form.time} onChange={set('time')} disabled={form.unknown} required={!form.unknown} />
            <label className="choice mt-2"><input type="checkbox" checked={form.unknown} onChange={set('unknown')} /> {t('timeUnknown')}</label>
          </div>
          <div className="col-md-6">
            <label htmlFor="k-city">{t('birthPlace')}</label>
            <select id="k-city" className="form-select" value={form.city} onChange={set('city')}>
              {CITIES.map((c) => <option key={c.id} value={c.id}>{cityName(c, locale)}</option>)}
            </select>
          </div>
        </div>
        <button type="submit" className="btn btn-gold w-100 mt-3 py-2" style={{ color: '#1a0533' }}>
          <i className="fas fa-dharmachakra me-2" aria-hidden="true" />{t('make')}
        </button>
        <p className="muted small mt-2 mb-0"><i className="fas fa-lock me-1" aria-hidden="true" />{t('kundliPrivacy')}</p>
      </form>

      {chart && (
        <div id="k-result" className="row g-3" aria-live="polite">
          <section className="col-12" aria-labelledby="k-sum">
            <div className="glass p-3 p-md-4">
              <h2 id="k-sum" className="app-section-title">{birth.name ? t('chartFor', { name: birth.name }) : t('summaryTitle')}</h2>
              <div className="row g-2">
                {chart.lagna && <div className="col-md-4"><div className="stat-pill"><span><small>{t('lagna')}</small><strong>{t(`rashi.${chart.lagna.sign}`)} {deg(chart.lagna.deg)}</strong></span></div></div>}
                <div className="col-md-4"><div className="stat-pill"><span><small>{t('rashiLabel')}</small><strong>{t(`rashi.${chart.moonSign}`)}</strong></span></div></div>
                <div className="col-md-4"><div className="stat-pill"><span><small>{t('janma')}</small><strong>{t('padaValue', { nak: t(`names.nakshatra.${chart.nakshatra}`), pada: chart.pada })}</strong></span></div></div>
              </div>
              {!chart.lagna && <p className="small text-warning mt-3 mb-0" role="note">{t('noTimeNote')}</p>}
              {canSave && (
                <button type="button" className="btn btn-outline-light btn-sm mt-3" disabled={saved}
                  onClick={() => { actions.updateMember(member.id, { birthTime: birth.time || null, birthCity: birth.city }); setSaved(true) }}>
                  <i className={`fas ${saved ? 'fa-check' : 'fa-floppy-disk'} me-1`} aria-hidden="true" />{saved ? t('saved') : t('saveBirth', { name: member.name })}
                </button>
              )}
            </div>
          </section>

          <section className="col-12" aria-label={t('chartTitle')}>
            <div className="glass p-3 p-md-4">
              <div className="row g-4 justify-content-center">
                {chart.lagna && <div className="col-md-6"><ChartSvg first={chart.lagna.sign} planets={chart.planets} title={t('chartTitle')} t={t} highlight /></div>}
                <div className="col-md-6"><ChartSvg first={chart.moonSign} planets={chart.planets} title={t('moonChartTitle')} t={t} highlight={!chart.lagna} /></div>
              </div>
            </div>
          </section>

          <section className="col-lg-6" aria-labelledby="k-planets">
            <div className="glass p-3 p-md-4 h-100">
              <h2 id="k-planets" className="app-section-title">{t('planetsTitle')}</h2>
              <div className="table-responsive">
                <table className="table table-sm k-table">
                  <thead><tr><th scope="col">{t('planet')}</th><th scope="col">{t('sign')}</th><th scope="col">{t('degree')}</th><th scope="col">{t('nakshatra')}</th>{chart.lagna && <th scope="col">{t('house')}</th>}</tr></thead>
                  <tbody>
                    {chart.planets.map((p) => (
                      <tr key={p.name}>
                        <th scope="row">{t(`planets.${p.name}`)}{p.retro && p.name !== 'Rahu' && p.name !== 'Ketu' && <abbr className="retro-tag" title={t('retro')}> {t('retroShort')}</abbr>}</th>
                        <td>{t(`rashi.${p.sign}`)}</td>
                        <td>{deg(p.deg)}</td>
                        <td>{t('padaValue', { nak: t(`names.nakshatra.${p.nakshatra}`), pada: p.pada })}</td>
                        {chart.lagna && <td>{new Intl.NumberFormat(locale).format(p.house)}</td>}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </section>

          <section className="col-lg-6" aria-labelledby="k-dasha">
            <div className="glass p-3 p-md-4 h-100">
              <h2 id="k-dasha" className="app-section-title">{t('dashaTitle')}</h2>
              {now && <p className="small"><strong>{t('runningNow', { maha: t(`planets.${now.maha.lord}`), sub: t(`planets.${now.sub.lord}`) })}</strong></p>}
              <ul className="dasha-list">
                {chart.dasha.map((d) => (
                  <li key={+d.start} className={now?.maha === d ? 'current' : ''}>
                    <details open={now?.maha === d}>
                      <summary><strong>{t(`planets.${d.lord}`)}</strong> <span className="muted small">{df.format(d.start)} – {df.format(d.end)}</span></summary>
                      <ul>
                        {d.subs.map((s) => (
                          <li key={+s.start} className={now?.sub === s ? 'current' : ''}>{t(`planets.${d.lord}`)}–{t(`planets.${s.lord}`)} <span className="muted small">{df.format(s.start)} – {df.format(s.end)}</span></li>
                        ))}
                      </ul>
                    </details>
                  </li>
                ))}
              </ul>
            </div>
          </section>
          <p className="muted small col-12 mb-0"><i className="fas fa-circle-info me-2" aria-hidden="true" />{t('kundliDisclaimer')} {t('method')}</p>
        </div>
      )}
    </div>
  )
}
