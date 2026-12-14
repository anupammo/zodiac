'use client'
import { useEffect, useState } from 'react'
import { useTranslations } from 'next-intl'
import { retrogrades, eclipses } from '@/lib/astro'
import { Link } from '@/i18n/navigation'
import { useAstroFormat, usePlaceName } from './common'

const DAY = 86400000

/** Text for one sky event (shared with the Today card). */
export function eventText(t, e) {
  const planet = e.body ? t(`planets.${e.body}`) : ''
  if (e.type === 'retro') return t('retroEvent', { planet, sign: t(`rashi.${e.sign}`) })
  if (e.type === 'direct') return t('directEvent', { planet, sign: t(`rashi.${e.sign}`) })
  const kind = t(`eclipseKind.${e.type === 'solar' && e.localKind ? e.localKind : e.kind}`)
  return t(e.type === 'lunar' ? 'lunarEvent' : 'solarEvent', { kind })
}

export function useSky(place, days = 366) {
  const [sky, setSky] = useState(null)
  useEffect(() => {
    // Heavy-ish (a few thousand position look-ups): run after paint.
    const id = setTimeout(() => {
      const from = new Date()
      const r = retrogrades(from, days)
      const events = [...r.events, ...eclipses(from, days, place)].sort((a, b) => a.date - b.date)
      setSky({ now: Object.keys(r.now).filter((k) => r.now[k]), events })
    }, 50)
    return () => clearTimeout(id)
  }, [place, days])
  return sky
}

const icon = (e) => (e.type === 'retro' ? 'fa-rotate-left' : e.type === 'direct' ? 'fa-arrow-right' : e.type === 'lunar' ? 'fa-moon' : 'fa-sun')

export default function SkyAlerts({ place, limit = 12 }) {
  const t = useTranslations('astro')
  const f = useAstroFormat(place.tz)
  const placeName = usePlaceName()
  const sky = useSky(place)
  return (
    <section className="col-12" aria-labelledby="sky-title" id="sky">
      <div className="glass p-3 p-md-4">
        <h2 id="sky-title" className="app-section-title mb-1">{t('skyTitle')}</h2>
        <p className="muted small">{t('skySub')}</p>
        {!sky ? <p className="muted small" role="status">…</p> : (
          <>
            {sky.now.length > 0 && (
              <p className="retro-now"><strong>{t('retroNow')}:</strong> {sky.now.map((b) => t(`planets.${b}`)).join(', ')}</p>
            )}
            <ol className="sky-list">
              {sky.events.slice(0, limit).map((e) => {
                const days = Math.max(0, Math.round((e.date - Date.now()) / DAY))
                return (
                  <li key={`${e.type}-${e.body || e.kind}-${+e.date}`} className={`sky-${e.type}`}>
                    <i className={`fas ${icon(e)}`} aria-hidden="true" />
                    <div>
                      <strong>{eventText(t, e)}</strong>
                      <span className="d-block small muted">
                        <time dateTime={e.date.toISOString()}>{f.date(e.date)}{e.type === 'lunar' || e.type === 'solar' ? `, ${f.time(e.date)}` : ''}</time> · {t('inDays', { days })}
                      </span>
                      {e.visible != null && <span className={`d-block small ${e.visible ? 'text-success' : 'muted'}`}>{t(e.visible ? 'visibleHere' : 'notVisibleHere', { place: placeName(place) })}</span>}
                    </div>
                  </li>
                )
              })}
            </ol>
            <p className="muted small mb-0">{t('skyHelp')} {t('eclipseSafety')} <Link href="/eclipse" className="footer-link">{t('eclipseMore')} →</Link></p>
          </>
        )}
      </div>
    </section>
  )
}
