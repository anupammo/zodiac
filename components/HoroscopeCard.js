import { useTranslations } from 'next-intl'
import Swatch from '@/components/Swatch'

// `stoneOnly`: the horoscope page shows today's colour and number in the kit chips
// above, so its lucky card keeps only the stone.
export default function HoroscopeCard({ horoscope, period = 'daily', stoneOnly = false }) {
  const t = useTranslations('horoscope')
  const c = useTranslations('cosmic')
  if (!horoscope) return null

  if (period === 'daily') {
    const sections = [
      { icon: 'fa-globe', label: t('general'), key: 'general' },
      { icon: 'fa-heart', label: t('love'), key: 'love' },
      { icon: 'fa-briefcase', label: t('career'), key: 'career' },
      { icon: 'fa-heartbeat', label: t('health'), key: 'health' },
    ]

    return (
      <div>
        <div className="row g-4 mb-4">
          {sections.map(({ icon, label, key }) => (
            <div className="col-12" key={key}>
              <div className="cosmic-card p-4">
                {/* hc-tone-*: the area's colour (globals.css). */}
                <div className={`d-flex align-items-center gap-2 mb-3 hc-tone-${key}`}>
                  <div className="hc-icon">
                    <i className={`fas ${icon} icon-md`} aria-hidden="true" />
                  </div>
                  <h3 className="hc-title">
                    {label}
                  </h3>
                </div>
                <p className="hc-text">
                  {horoscope[key]}
                </p>
              </div>
            </div>
          ))}
        </div>

        {/* Lucky info */}
        <div className="cosmic-card p-4">
          <h3 className="hc-h3 fs-body">
            <i className="fas fa-star me-2" aria-hidden="true" />
            {t('lucky')}
          </h3>
          <div className="row g-3">
            {[
              { label: t('luckyColor'), value: <Swatch color={horoscope.luckyColorKey} label={c(`colors.${horoscope.luckyColorKey}`)} />, icon: 'fa-palette' },
              { label: t('luckyNumber'), value: horoscope.luckyNumber, icon: 'fa-hashtag' },
              { label: t('luckyStone'), value: c(`stones.${horoscope.luckyStoneKey}`), icon: 'fa-gem' },
            ].slice(stoneOnly ? 2 : 0).map(({ label, value, icon }) => (
              <div className={stoneOnly ? 'col-12' : 'col-4'} key={label}>
                <div className="text-center p-3 stat-tile">
                  <i className={`fas ${icon} stat-tile-icon`} aria-hidden="true" />
                  <div className="stat-tile-value icon-md">{value}</div>
                  <div className="stat-tile-label">{label}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    )
  }

  if (period === 'weekly') {
    return (
      <div className="cosmic-card p-4">
        <h3 className="hc-h3">
          <i className="fas fa-calendar-week me-2" aria-hidden="true" />
          {t('weekTitle')}
        </h3>
        <p className="hc-period-text">
          {horoscope.weekly}
        </p>
      </div>
    )
  }

  return (
    <div className="cosmic-card p-4">
      <h3 className="hc-h3">
        <i className="fas fa-calendar-alt me-2" aria-hidden="true" />
        {t('monthTitle')}
      </h3>
      <p className="hc-period-text">
        {horoscope.monthly}
      </p>
    </div>
  )
}
