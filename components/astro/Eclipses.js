'use client'
import { useEffect, useState } from 'react'
import { useTranslations } from 'next-intl'
import { runAstro } from '@/lib/astro/run'
import { track } from '@/lib/analytics'
import { usePlace, usePlaceName, useAstroFormat, PlacePicker } from './common'
import { eventText } from './SkyAlerts'

const DAY = 86400000
// About as many rows as three years of eclipses (usually 15-17), so the list does not jump when it arrives.
const SKELETON_ROWS = 16

/** Every eclipse in the next three years, with whether it can be seen from the chosen place. */
export default function EclipseView({ initialCity }) {
  const t = useTranslations('astro')
  const e = useTranslations('eclipse')
  const { place, setPlace, locate, status } = usePlace(initialCity)
  const placeName = usePlaceName()
  const f = useAstroFormat(place.tz)
  const [list, setList] = useState(null)

  useEffect(() => { track('eclipse_open') }, [])
  useEffect(() => {
    setList(null)
    let live = true
    // About three years of eclipse searches: run in the sky Web Worker.
    runAstro('eclipses', { from: Date.now() - DAY / 4, days: 1100, place: { lat: place.lat, lon: place.lon, tz: place.tz } })
      .then((r) => live && setList(r)).catch(() => live && setList([]))
    return () => { live = false }
  }, [place])

  const nextVisible = list?.find((x) => x.visible)

  return (
    <div className="glass p-3 p-md-4" id="list">
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
        <h2 className="app-section-title mb-0">{e('listTitle')}</h2>
        <PlacePicker place={place} setPlace={setPlace} locate={locate} status={status} id="e-place" />
      </div>
      {!list ? (
        <div aria-busy="true">
          <span className="visually-hidden" role="status">{e('loading')}</span>
          <p className="eclipse-next is-skeleton" aria-hidden="true"><span className="skeleton-line w-75" /></p>
          <ol className="eclipse-list list-unstyled mb-0" aria-hidden="true">
            {Array.from({ length: SKELETON_ROWS }, (_, i) => (
              <li key={i} className="eclipse-item is-skeleton">
                <span className="eclipse-icon skeleton-block" />
                <div className="flex-grow-1">
                  <span className="skeleton-line w-50" />
                  <span className="skeleton-line skeleton-line-sm w-75" />
                </div>
                <span className="skeleton-pill" />
              </li>
            ))}
          </ol>
          <p className="small mt-3 mb-0" aria-hidden="true"><span className="skeleton-line skeleton-line-sm w-75" /></p>
        </div>
      ) : (
        <>
          {nextVisible && (
            <p className="eclipse-next">
              <i className={`fas ${nextVisible.type === 'lunar' ? 'fa-moon' : 'fa-sun'} me-2`} aria-hidden="true" />
              {e('nextVisible', { place: placeName(place), what: eventText(t, nextVisible), date: f.date(nextVisible.date), days: Math.max(0, Math.round((nextVisible.date - Date.now()) / DAY)) })}
            </p>
          )}
          <ol className="eclipse-list list-unstyled mb-0">
            {list.map((x) => (
              <li key={`${x.type}-${+x.date}`} className={`eclipse-item ${x.type} ${x.visible ? 'visible' : ''}`}>
                <span className="eclipse-icon" aria-hidden="true"><i className={`fas ${x.type === 'lunar' ? 'fa-moon' : 'fa-sun'}`} /></span>
                <div className="flex-grow-1">
                  <strong>{eventText(t, x)}</strong>
                  <span className="d-block small muted">
                    <time dateTime={x.date.toISOString()}>{f.date(x.date)}, {f.time(x.date)}</time>
                    {x.type === 'lunar' && x.durationMin ? ` · ${e('duration', { h: Math.floor(x.durationMin / 60), m: x.durationMin % 60 })}` : ''}
                  </span>
                  {x.type === 'lunar' && x.kind === 'penumbral' && <span className="d-block small muted">{e('penumbralNote')}</span>}
                  {/* Phones: the visibility pill sits under the text so the title keeps the full width. */}
                  <span className={`badge rounded-pill mt-1 d-sm-none ${x.visible ? 'bg-success text-dark' : 'bg-secondary'}`}>
                    {x.visible ? e('seen') : e('notSeen')}
                  </span>
                </div>
                <span className={`badge rounded-pill d-none d-sm-inline-block ${x.visible ? 'bg-success text-dark' : 'bg-secondary'}`}>
                  {x.visible ? e('seen') : e('notSeen')}
                </span>
              </li>
            ))}
          </ol>
          <p className="small muted mt-3 mb-0">{e('listHelp', { place: placeName(place) })}</p>
        </>
      )}
    </div>
  )
}
