'use client'
import { useEffect, useState } from 'react'
import { useTranslations, useLocale } from 'next-intl'
import Icon3D from '@/components/Icon3D'
import { useAnnounce } from '@/components/LiveRegion'
import { COLOR_HEX } from '@/lib/cosmic/data'
import { pickFor } from './useCosmic'
import { runAstro } from '@/lib/astro/run'
import { intlLocale, timeOptions } from '@/i18n/routing'

// Formatting helpers fixed to the guidance place's timezone.
export function useFmt(tz) {
  const locale = useLocale()
  const time = new Intl.DateTimeFormat(intlLocale(locale), { ...timeOptions(locale), timeZone: tz })
  const day = new Intl.DateTimeFormat(intlLocale(locale), { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' })
  const date = new Intl.DateTimeFormat(intlLocale(locale), { day: 'numeric', month: 'short', timeZone: tz })
  const num = new Intl.NumberFormat(intlLocale(locale))
  return {
    time: (d) => (d ? time.format(new Date(d)) : '—'),
    range: (r) => (r ? `${time.format(new Date(r.start))} – ${time.format(new Date(r.end))}` : '—'),
    dayKey: (k) => { const [y, m, d] = k.split('-').map(Number); return day.format(new Date(Date.UTC(y, m - 1, d, 12))) },
    date: (d) => date.format(new Date(d)),
    num: (n) => num.format(n),
  }
}

export function Swatch({ color, label }) {
  return <span className="swatch-chip"><span className="dot" style={{ background: COLOR_HEX[color] }} aria-hidden="true" />{label}</span>
}

export function Stars({ score, label }) {
  return (
    <span className="day-stars" role="img" aria-label={label}>
      {[1, 2, 3, 4, 5].map((i) => <i key={i} className={`fa${i <= score ? 's' : 'r'} fa-star`} aria-hidden="true" />)}
    </span>
  )
}

/** The day's do's and don'ts, as plain strings (also used by the checklist and sharing). */
export function dayAdvice(c, guide, member, f) {
  const seed = `${member.id}|${guide.key}`
  const dos = [...c.raw(`moonDo.${guide.moonHouse}`), c(`weekdayDo.${guide.dow}`)]
  if (guide.tithiNote) dos.push(c(`tithi.${guide.tithiNote}`))
  const donts = [...c.raw(`moonDont.${guide.moonHouse}`)]
  if (guide.rahuKaal) donts.push(c('rahuDont', { range: f.range(guide.rahuKaal) }))
  return { dos, donts, mainDo: pickFor(c.raw(`moonDo.${guide.moonHouse}`), seed) }
}

const ORD = (c, h) => c(`houseOrd.${h}`)

/** Plain-text summary of a person's day, for WhatsApp and the share sheet. */
export function guidanceText({ c, a, f, member, guide, advice, profile, url }) {
  const lines = [
    c('shareHead', { name: member.name, date: f.dayKey(guide.key) }),
    `${'★'.repeat(guide.score)}${'☆'.repeat(5 - guide.score)} ${c(`score.${guide.score}`)} · ${c(`moonTheme.${guide.moonHouse}`)}`,
    `✅ ${c('dos')}: ${advice.dos.slice(0, 2).join('; ')}`,
    `⛔ ${c('donts')}: ${advice.donts.slice(0, 2).join('; ')}`,
    `🎨 ${c('luckyColor')}: ${guide.colors.map((k) => c(`colors.${k}`)).join(', ')}${guide.number ? ` · 🔢 ${c('luckyNumber')}: ${guide.number}` : ''}`,
  ]
  if (profile?.remedy) lines.push(`🕉️ ${c('mantraL')}: ${c(`mantra.${profile.remedy.planet}`)}`)
  if (guide.chandrashtama) lines.push(`⚠️ ${c('chandrashtama')}`)
  lines.push('', c('shareFoot'), url)
  return lines.join('\n')
}

/** WhatsApp, the phone's share sheet and copy, for any text. */
export function ShareGuidance({ text, onShare, label, subject }) {
  const c = useTranslations('cosmic')
  const announce = useAnnounce()
  const [canShare, setCanShare] = useState(false)
  const [copied, setCopied] = useState(false)
  useEffect(() => { setCanShare(typeof navigator !== 'undefined' && Boolean(navigator.share)) }, [])
  const share = async () => { onShare?.('native'); try { await navigator.share({ text }) } catch { /* cancelled */ } }
  const copy = async () => { try { await navigator.clipboard.writeText(text); setCopied(true); announce(c('copied')); setTimeout(() => setCopied(false), 2000); onShare?.('copy') } catch { /* blocked */ } }
  return (
    <div className="share-guide d-flex flex-wrap align-items-center gap-2">
      <span className="small muted me-1">{label || c('shareGuide')}</span>
      <a className="btn btn-sm btn-whatsapp" href={`https://wa.me/?text=${encodeURIComponent(text)}`} target="_blank" rel="noopener noreferrer" onClick={() => onShare?.('whatsapp')}>
        <i className="fab fa-whatsapp me-1" aria-hidden="true" />WhatsApp
      </a>
      {canShare && <button type="button" className="btn btn-sm btn-outline-cosmic" onClick={share}><i className="fas fa-share-nodes me-1" aria-hidden="true" />{c('shareMore')}</button>}
      <button type="button" className="btn btn-sm btn-outline-cosmic" aria-label={subject ? c('copyFor', { name: subject }) : undefined} onClick={copy}><i className={`fas ${copied ? 'fa-check' : 'fa-copy'} me-1`} aria-hidden="true" />{copied ? c('copied') : c('copy')}</button>
    </div>
  )
}

export function GuidanceCard({ data, member, initialTab = 'day', children }) {
  const c = useTranslations('cosmic')
  const a = useTranslations('astro')
  const [tab, setTab] = useState(initialTab)
  const f = useFmt(data?.where?.tz || 'Asia/Kolkata')
  if (!data?.profile) return null
  const { profile, day, week, month } = data
  const advice = dayAdvice(c, day, member, f)
  const rashi = a(`rashi.${profile.moonSign}`)
  const TABS = [['day', c('tabDay')], ...(week ? [['week', c('tabWeek')]] : []), ...(month ? [['month', c('tabMonth')]] : [])]

  return (
    <section className="col-12" aria-labelledby="guide-title" id="guide">
      <div className="glass p-3 p-md-4 guide-card">
        <div className="d-flex flex-wrap justify-content-between align-items-start gap-2 mb-2">
          <div>
            <h2 id="guide-title" className="app-section-title m-0">{c('guideTitle', { name: member.name })}</h2>
            <span className="muted small">{c('basedOn', { sign: rashi })}{profile.moonSure ? '' : ` ${c('basedOnApprox')}`}</span>
          </div>
          {TABS.length > 1 && (
            <div className="zodiac-toggle" role="tablist" aria-label={c('guideTitle', { name: member.name })}>
              {TABS.map(([id, label]) => (
                <button key={id} type="button" role="tab" aria-selected={tab === id} className={tab === id ? 'active' : ''} onClick={() => setTab(id)}>{label}</button>
              ))}
            </div>
          )}
        </div>

        {tab === 'day' && (
          <div role="tabpanel">
            <div className="d-flex flex-wrap align-items-center gap-3 mb-3">
              <Stars score={day.score} label={c('scoreLabel', { score: day.score })} />
              <strong>{c(`score.${day.score}`)}</strong>
              <span className="muted small">{c(`moonTheme.${day.moonHouse}`)}</span>
            </div>
            {day.chandrashtama && <p className="guide-alert" role="note"><i className="fas fa-triangle-exclamation me-2" aria-hidden="true" />{c('chandrashtama')}</p>}
            <div className="row g-3">
              <div className="col-md-6">
                <h3 className="guide-h do"><i className="fas fa-circle-check me-2" aria-hidden="true" />{c('dos')}</h3>
                <ul className="guide-list">{advice.dos.map((x, i) => <li key={i}>{x}</li>)}</ul>
              </div>
              <div className="col-md-6">
                <h3 className="guide-h dont"><i className="fas fa-circle-xmark me-2" aria-hidden="true" />{c('donts')}</h3>
                <ul className="guide-list">{advice.donts.map((x, i) => <li key={i}>{x}</li>)}</ul>
              </div>
            </div>
            <dl className="luck-grid mt-3 mb-0">
              <div><dt>{c('luckyColor')}</dt><dd>{day.colors.map((k) => <Swatch key={k} color={k} label={c(`colors.${k}`)} />)}</dd></div>
              {day.number && <div><dt>{c('luckyNumber')}</dt><dd><strong className="luck-num">{f.num(day.number)}</strong> <span className="small muted">{c(`numTheme.${day.number}`)}</span></dd></div>}
              {day.abhijit && <div><dt>{c('luckyTime')}</dt><dd>{f.range(day.abhijit)}</dd></div>}
              <div><dt>{c('dayLordL')}</dt><dd>{a(`planets.${day.dayLord}`)}{day.favorableDay ? ` · ${c('powerDay')}` : ''}</dd></div>
            </dl>
          </div>
        )}

        {tab === 'week' && week && (
          <div role="tabpanel">
            <ol className="week-moon list-unstyled">
              {week.days.map((d) => (
                <li key={d.key} className={d.caution ? 'caution' : d.good ? 'good' : ''}>
                  <span className="small">{f.dayKey(d.key)}</span>
                  <strong>{d.caution ? c('cautionShort') : d.good ? c('goodShort') : c('neutralShort')}</strong>
                  <span className="muted" style={{ fontSize: '0.72rem' }}>{c('moonIn', { ord: ORD(c, d.moonHouse) })}</span>
                </li>
              ))}
            </ol>
            <p className="small mb-3">
              {week.best.length ? c('bestDays', { days: week.best.map(f.dayKey).join(', ') }) : c('noBestDays')}{' '}
              {week.caution.length ? c('cautionDays', { days: week.caution.map(f.dayKey).join(', ') }) : c('noCaution')}
            </p>
            <h3 className="guide-h">{c('weekFocus')}</h3>
            <ul className="guide-list">
              {week.focus.map((p) => (
                <li key={p.name}><strong>{a(`planets.${p.name}`)}</strong> · {c('inHouse', { ord: ORD(c, p.house), area: c(`houseArea.${p.house}`) })}: {c(`planetAdvice.${p.name}.${p.good ? 'good' : 'bad'}`)}</li>
              ))}
            </ul>
            <EventsList c={c} a={a} f={f} ingresses={week.ingresses} stations={week.stations} />
          </div>
        )}

        {tab === 'month' && month && (
          <div role="tabpanel">
            <SaturnStatus c={c} status={month.saturnStatus} />
            <ul className="guide-list mt-2">
              {['sun', 'jupiter', 'saturn', 'rahu', 'mars', 'venus'].map((k) => {
                const p = month[k]
                return <li key={k}><strong>{a(`planets.${p.name}`)}</strong> · {c('inHouse', { ord: ORD(c, p.house), area: c(`houseArea.${p.house}`) })}: {c(`planetAdvice.${p.name}.${p.good ? 'good' : 'bad'}`)}</li>
              })}
            </ul>
            {month.personalMonth && <p className="small mb-2"><strong>{c('personalMonth', { n: month.personalMonth })}</strong> {c(`numTheme.${month.personalMonth}`)}</p>}
            <EventsList c={c} a={a} f={f} ingresses={month.ingresses} stations={month.stations} eclipses={month.eclipses} />
          </div>
        )}
        {children && <div className="mt-3">{children}</div>}
        <p className="muted mt-3 mb-0" style={{ fontSize: '0.75rem' }}>{c('method')}</p>
      </div>
    </section>
  )
}

function EventsList({ c, a, f, ingresses = [], stations = [], eclipses = [] }) {
  const items = [
    ...ingresses.map((e) => ({ d: e.date, text: c('ingress', { planet: a(`planets.${e.name}`), sign: a(`rashi.${e.to}`) }), icon: 'fa-right-to-bracket' })),
    ...stations.map((e) => ({ d: e.date, text: a(e.type === 'retro' ? 'retroEvent' : 'directEvent', { planet: a(`planets.${e.body}`), sign: a(`rashi.${e.sign}`) }), icon: e.type === 'retro' ? 'fa-rotate-left' : 'fa-arrow-right' })),
    ...eclipses.map((e) => ({ d: e.date, text: `${a(e.type === 'lunar' ? 'lunarEvent' : 'solarEvent', { kind: a(`eclipseKind.${e.kind}`) })}${e.visible ? ` · ${c('visible')}` : ''}`, icon: e.type === 'lunar' ? 'fa-moon' : 'fa-sun' })),
  ].sort((x, y) => x.d - y.d)
  if (!items.length) return null
  return (
    <>
      <h3 className="guide-h mt-3">{c('skyEvents')}</h3>
      <ul className="guide-list">{items.map((x, i) => <li key={i}><i className={`fas ${x.icon} me-2 muted`} aria-hidden="true" /><strong>{f.date(x.d)}</strong> · {x.text}</li>)}</ul>
    </>
  )
}

export function SaturnStatus({ c, status }) {
  if (status.kind === 'none') return <p className="small mb-0"><i className="fas fa-circle-check me-2 text-success" aria-hidden="true" />{c('saturnNone')}</p>
  return (
    <p className="guide-alert mb-0" role="note">
      <strong className="d-block">{status.kind === 'sadeSati' ? c('sadeSatiTitle', { phase: status.phase }) : c('dhaiyaTitle')}</strong>
      {status.kind === 'sadeSati' ? c(`sadeSati.${status.phase}`) : c('dhaiya')}
    </p>
  )
}

export function PlanetsCard({ data }) {
  const c = useTranslations('cosmic')
  const a = useTranslations('astro')
  if (!data?.profile) return null
  return (
    <section className="col-lg-6" aria-labelledby="planets-title">
      <div className="glass p-3 p-md-4 h-100">
        <div className="d-flex align-items-center gap-3 mb-2">
          <Icon3D name="planet" size={40} />
          <div>
            <h2 id="planets-title" className="app-section-title m-0">{c('planetsTitle')}</h2>
            <span className="muted small">{c('planetsSub', { sign: a(`rashi.${data.profile.moonSign}`) })}</span>
          </div>
        </div>
        <div className="table-responsive">
          <table className="table table-sm planets-table mb-0">
            <thead><tr><th scope="col">{c('planet')}</th><th scope="col">{c('signCol')}</th><th scope="col">{c('houseCol')}</th><th scope="col">{c('effectCol')}</th></tr></thead>
            <tbody>
              {data.day.transits.map((p) => (
                <tr key={p.name}>
                  <th scope="row">{a(`planets.${p.name}`)}{p.retro && p.name !== 'Rahu' && p.name !== 'Ketu' ? <sup title={c('retro')}> ℞</sup> : ''}</th>
                  <td>{a(`rashi.${p.sign}`)}</td>
                  <td>{ORD(c, p.house)}</td>
                  <td><span className={`effect ${p.good ? 'good' : 'bad'}`}>{c(p.good ? 'supportive' : 'challenging')}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="muted mt-2 mb-0" style={{ fontSize: '0.75rem' }}>{c('planetsHelp')}</p>
      </div>
    </section>
  )
}

export function RemediesCard({ data, compact = false }) {
  const c = useTranslations('cosmic')
  const a = useTranslations('astro')
  if (!data?.profile) return null
  const r = data.profile.remedy
  const signName = a(`rashi.${r.sign}`)
  const vara = a(`names.vara.${r.day}`)
  return (
    <section className={compact ? '' : 'col-lg-6'} aria-labelledby={`rem-title-${compact ? 'c' : 'f'}`}>
      <div className={`glass p-3 p-md-4 ${compact ? '' : 'h-100'}`}>
        <div className="d-flex align-items-center gap-3 mb-2">
          <Icon3D name="gem" size={40} />
          <div>
            <h2 id={`rem-title-${compact ? 'c' : 'f'}`} className="app-section-title m-0">{c('remediesTitle')}</h2>
            <span className="muted small">{c(`remedyFrom.${r.from}`, { sign: signName, planet: a(`planets.${r.planet}`) })}</span>
          </div>
        </div>
        <dl className="luck-grid mb-2">
          <div><dt>{c('colorsL')}</dt><dd>{r.colors.map((k) => <Swatch key={k} color={k} label={c(`colors.${k}`)} />)}</dd></div>
          <div><dt>{c('stoneL')}</dt><dd>{c(`stones.${r.stone}`)} <span className="small muted">· {c('altL')}: {c(`stones.${r.alt}`)}</span></dd></div>
          <div><dt>{c('metalL')}</dt><dd>{c(`metals.${r.metal}`)}</dd></div>
          <div><dt>{c('dayL')}</dt><dd>{vara}</dd></div>
          <div><dt>{c('dirL')}</dt><dd>{c(`dirs.${r.dir}`)}</dd></div>
          <div><dt>{c('numberL')}</dt><dd>{r.number}</dd></div>
          <div className="wide"><dt>{c('mantraL')}</dt><dd><span className="mantra">{c(`mantra.${r.planet}`)}</span> <span className="small muted">{c('mantraHow', { vara })}</span></dd></div>
        </dl>
        <p className="muted mb-0" style={{ fontSize: '0.75rem' }}><i className="fas fa-circle-info me-1" aria-hidden="true" />{c('gemCaution')}</p>
      </div>
    </section>
  )
}

export function MoodCard({ data, logs }) {
  const c = useTranslations('cosmic')
  const [ins, setIns] = useState(null)
  const moodSig = JSON.stringify(Object.entries(logs || {}).map(([k, d]) => [k, d?.mood]))
  useEffect(() => {
    if (!data?.profile) return
    let live = true
    runAstro('mood', { profile: data.profile, logs: JSON.parse(JSON.stringify(logs || {})), tz: data.where.tz }).then((r) => live && setIns(r)).catch(() => {})
    return () => { live = false }
  }, [data?.profile, data?.where?.tz, moodSig]) // eslint-disable-line react-hooks/exhaustive-deps
  if (!data?.profile || !ins) return null
  return (
    <section className="col-lg-6" aria-labelledby="mood-title">
      <div className="glass p-3 p-md-4 h-100">
        <div className="d-flex align-items-center gap-3 mb-2">
          <Icon3D name="moon" size={40} />
          <h2 id="mood-title" className="app-section-title m-0">{c('moodTitle')}</h2>
        </div>
        {!ins.ready ? (
          <>
            <p className="mb-2">{c('moodNeed', { left: 7 - ins.count })}</p>
            <div className="xp-bar" role="progressbar" aria-valuemin={0} aria-valuemax={7} aria-valuenow={ins.count} aria-label={c('moodTitle')}><span style={{ width: `${(ins.count / 7) * 100}%` }} /></div>
          </>
        ) : (
          <ul className="guide-list mb-0">
            <li>{ins.waxing != null && ins.waning != null ? (Math.abs(ins.waxing - ins.waning) < 0.3 ? c('moodPhase.same') : c(ins.waxing > ins.waning ? 'moodPhase.waxing' : 'moodPhase.waning')) : c('moodPhase.same')}</li>
            {ins.best && <li>{c('moodBest', { ord: ORD(c, ins.best.house), area: c(`houseArea.${ins.best.house}`) })}</li>}
            {ins.worst && ins.worst.house !== ins.best?.house && <li>{c('moodWorst', { ord: ORD(c, ins.worst.house), area: c(`houseArea.${ins.worst.house}`) })}</li>}
          </ul>
        )}
        <p className="muted mt-2 mb-0" style={{ fontSize: '0.75rem' }}>{c('moodPrivacy')}</p>
      </div>
    </section>
  )
}
