// Today's lucky colour, number, best hour and go-slow time (lib/kit/rules.js dayLuck).
// Shared: no hooks beyond translations, so server pages and client views both use it.
import { useTranslations } from 'next-intl'
import { Link } from '@/i18n/navigation'
import Swatch from '@/components/Swatch'
import { useKitFmt } from './fmt'

export default function DayLuck({ luck, compact = false }) {
  const k = useTranslations('kit')
  const c = useTranslations('cosmic')
  const f = useKitFmt()
  if (!luck) return null
  return (
    <div className={`kit-luck-wrap${compact ? ' is-compact' : ''}`}>
      <ul className="kit-luck" aria-label={k('luckToday')}>
        <li className="kit-chip">
          <span className="kit-chip-label"><i className="fas fa-palette" aria-hidden="true" />{c('luckyColor')}</span>
          <Swatch color={luck.color} label={c(`colors.${luck.color}`)} />
        </li>
        <li className="kit-chip">
          <span className="kit-chip-label"><i className="fas fa-hashtag" aria-hidden="true" />{c('luckyNumber')}</span>
          <strong className="kit-chip-num">{f.num(luck.number)}</strong>
        </li>
        {luck.hour && (
          <li className="kit-chip">
            <span className="kit-chip-label"><i className="fas fa-sun" aria-hidden="true" />{k('bestHour')}</span>
            <span><time>{f.time(luck.hour.start)}</time> – <time>{f.time(luck.hour.end)}</time></span>
          </li>
        )}
        {!compact && (
          <li className="kit-chip">
            <span className="kit-chip-label"><i className="fas fa-hourglass-half" aria-hidden="true" />{k('goSlow')}</span>
            <span><time>{f.time(luck.rahu.start)}</time> – <time>{f.time(luck.rahu.end)}</time></span>
          </li>
        )}
      </ul>
      <p className="kit-note">
        {k('approx')}
        {!compact && <> · <Link href="/panchang" prefetch={false}>{k('exactTimes')}<span aria-hidden="true"> →</span></Link></>}
      </p>
    </div>
  )
}
