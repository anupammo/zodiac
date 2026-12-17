'use client'
import { useCallback, useEffect, useState } from 'react'
import { useLocale, useTranslations } from 'next-intl'
import { CITIES, cityById, cityName, cityIdFor, guessCityId, deviceTimeZone } from '@/lib/astro/places'
import { dateKey, localDate } from '@/lib/astro'
import { intlLocale } from '@/i18n/routing'

const KEY = 'zs.place'

export function readPlace() {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || 'null')
    if (v?.id === 'here' && Number.isFinite(v.lat) && Number.isFinite(v.lon) && v.tz) return v
    if (v?.id && cityById(v.id)) return cityById(v.id)
  } catch { /* ignore */ }
  return null
}

function savePlace(p) {
  try { localStorage.setItem(KEY, JSON.stringify(p.id === 'here' ? { id: 'here', lat: p.lat, lon: p.lon, tz: p.tz } : { id: p.id })) } catch { /* ignore */ }
}

/**
 * The place used for Panchang: the saved choice, else the family member's
 * state capital, else a guess from the phone's timezone. `initial` is used
 * for the first render so server and client HTML match.
 */
export function usePlace(initialId, member = null) {
  const [place, setPlaceState] = useState(() => cityById(initialId) || cityById('delhi'))
  const [status, setStatus] = useState('idle')
  useEffect(() => {
    const saved = readPlace()
    const id = saved ? null : cityIdFor(member) || guessCityId()
    const next = saved || cityById(id)
    if (next && (next.id !== place.id || next.lat !== place.lat)) setPlaceState(next)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [member?.id])

  const setPlace = useCallback((p) => { setPlaceState(p); savePlace(p) }, [])
  const locate = useCallback(() => {
    if (!navigator.geolocation) { setStatus('failed'); return }
    setStatus('locating')
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const p = { id: 'here', lat: +pos.coords.latitude.toFixed(3), lon: +pos.coords.longitude.toFixed(3), tz: deviceTimeZone() }
        setPlace(p)
        setStatus('idle')
      },
      () => setStatus('failed'),
      { maximumAge: 6 * 3600000, timeout: 15000 },
    )
  }, [setPlace])
  return { place, setPlace, locate, status }
}

export function usePlaceName() {
  const locale = useLocale()
  const t = useTranslations('astro')
  return (p) => (p?.id === 'here' ? t('myLocation') : cityName(p, locale))
}

/** Local date key "today" at a place. */
export const todayAt = (place, now = Date.now()) => dateKey(localDate(now, place.tz))

/** Time and date formatters fixed to the place's timezone (identical on server and client). */
export function useAstroFormat(tz) {
  const locale = useLocale()
  const time = new Intl.DateTimeFormat(intlLocale(locale), { hour: 'numeric', minute: '2-digit', timeZone: tz })
  const dayTime = new Intl.DateTimeFormat(intlLocale(locale), { weekday: 'short', hour: 'numeric', minute: '2-digit', timeZone: tz })
  const date = new Intl.DateTimeFormat(intlLocale(locale), { day: 'numeric', month: 'short', year: 'numeric', timeZone: tz })
  const longDate = new Intl.DateTimeFormat(intlLocale(locale), { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: tz })
  const dayKeyOf = (d) => dateKey(localDate(d.getTime(), tz))
  return {
    time: (d) => (d ? time.format(d) : '—'),
    // Shows the weekday when the moment falls on another local day than `key`.
    timeFrom: (d, key) => (!d ? '—' : dayKeyOf(d) === key ? time.format(d) : dayTime.format(d)),
    range: (r) => (r ? `${time.format(r.start)} – ${time.format(r.end)}` : '—'),
    date: (d) => date.format(d),
    longDate: (key) => { const [y, m, dd] = key.split('-').map(Number); return longDate.format(new Date(Date.UTC(y, m - 1, dd, 12))) },
    keyOf: dayKeyOf,
  }
}

export function PlacePicker({ place, setPlace, locate, status, id = 'place' }) {
  const t = useTranslations('astro')
  const locale = useLocale()
  return (
    <div className="place-picker">
      <label htmlFor={id} className="visually-hidden">{t('location')}</label>
      <select id={id} className="form-select form-select-sm" value={place.id}
        onChange={(e) => { if (e.target.value === 'here') locate(); else setPlace(cityById(e.target.value)) }}>
        {place.id === 'here' && <option value="here">{t('myLocation')}</option>}
        {CITIES.map((c) => <option key={c.id} value={c.id}>{cityName(c, locale)}</option>)}
      </select>
      <button type="button" className="btn btn-outline-light btn-sm" onClick={locate} disabled={status === 'locating'}>
        <i className="fas fa-location-crosshairs me-1" aria-hidden="true" />{status === 'locating' ? t('locating') : t('useMyLocation')}
      </button>
      {status === 'failed' && <p className="small text-warning mb-0 w-100" role="alert">{t('locationFailed')}</p>}
    </div>
  )
}

/** Moon phase drawn as an SVG: phase 0 = new, 180 = full. */
export function MoonIcon({ phase, size = 56, label }) {
  const r = 24
  const k = Math.cos((phase * Math.PI) / 180) // 1 new … -1 full
  const waxing = phase < 180
  // Lit part: a half disc on the lit side plus an ellipse that grows or eats into it.
  const rx = Math.abs(k) * r
  const lit = waxing ? 1 : 0
  const sweepOuter = lit
  const sweepInner = k > 0 ? 1 - lit : lit
  const d = `M 30 6 A ${r} ${r} 0 0 ${sweepOuter} 30 54 A ${rx} ${r} 0 0 ${sweepInner} 30 6 Z`
  return (
    <svg width={size} height={size} viewBox="0 0 60 60" role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : 'true'} className="moon-icon">
      <defs>
        <radialGradient id="moonLit" cx="40%" cy="35%" r="70%">
          <stop offset="0%" stopColor="#fffbea" />
          <stop offset="100%" stopColor="#e9d8a6" />
        </radialGradient>
      </defs>
      <circle cx="30" cy="30" r={r} fill="#2a2347" stroke="rgba(255,255,255,0.15)" />
      <path d={d} fill="url(#moonLit)" />
    </svg>
  )
}
