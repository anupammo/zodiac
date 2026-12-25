// The Lucky & Avoid card of a sign page: best and "go easy on" for every remedy, from
// the one rule set in lib/kit/rules.js. Server component (no client JS).
import { useTranslations } from 'next-intl'
import Icon3D from '@/components/Icon3D'
import Swatch from '@/components/Swatch'
import { signKit, STRONG_STONES } from '@/lib/kit/rules'
import { useKitFmt } from './fmt'

export default function LuckyKit({ sign, id = 'kit' }) {
  const k = useTranslations('kit')
  const c = useTranslations('cosmic')
  const terms = useTranslations('terms')
  const f = useKitFmt()
  const kit = signKit(sign.slug)
  const none = <><span aria-hidden="true">—</span><span className="visually-hidden">{k('none')}</span></>
  const stone = (s) => (
    <span key={s} className="kit-item">{c(`stones.${s}`)}{STRONG_STONES.includes(s) && <span className="kit-strong">{k('strong')}</span>}</span>
  )
  const join = (xs) => xs.join(', ')
  const rows = [
    { key: 'gemstone', icon: 'fa-gem', best: stone(kit.best.stone), avoid: kit.avoid.stones.map(stone) },
    { key: 'substitute', icon: 'fa-circle-dot', best: c(`stones.${kit.best.alt}`), avoid: none },
    { key: 'metal', icon: 'fa-ring', best: c(`metals.${kit.best.metal}`), avoid: kit.avoid.metals.length ? join(kit.avoid.metals.map((m) => c(`metals.${m}`))) : k('none') },
    { key: 'colours', icon: 'fa-palette', best: kit.best.colors.map((x) => <Swatch key={x} color={x} label={c(`colors.${x}`)} />), avoid: kit.avoid.colors.map((x) => <Swatch key={x} color={x} label={c(`colors.${x}`)} />) },
    { key: 'numbers', icon: 'fa-hashtag', best: <span className="kit-nums">{join(kit.best.numbers.map(f.num))}</span>, avoid: <span className="kit-nums">{join(kit.avoid.numbers.map(f.num))}</span> },
    { key: 'day', icon: 'fa-calendar-day', best: f.weekday(kit.best.day), avoid: join(kit.avoid.days.map(f.weekday)) },
    { key: 'direction', icon: 'fa-compass', best: c(`dirs.${kit.best.dir}`), avoid: join(kit.avoid.dirs.map((d) => c(`dirs.${d}`))) },
  ]
  const ruler = terms(`planets.${kit.ruler}`)
  return (
    <section className="mb-5" aria-labelledby={id} id={`${id}-section`}>
      <div className="d-flex align-items-center gap-3 mb-1">
        <Icon3D name="gem" size={44} />
        <h2 id={id} className="kit-h2 mb-0">{k('kitTitle')}</h2>
      </div>
      <p className="kit-lead">{k('kitSub')}</p>
      <div className="section-divider" style={{ margin: '0.5rem 0 1.25rem' }} />
      <div className="cosmic-card p-3 p-md-4">
        <table className="kit-table">
          <caption className="visually-hidden">{k('kitTitle')}</caption>
          <thead>
            <tr>
              <th scope="col"><span className="visually-hidden">{k('remedy')}</span></th>
              <th scope="col" className="kit-col-best"><i className="fas fa-circle-check me-1" aria-hidden="true" />{k('best')}</th>
              <th scope="col" className="kit-col-avoid"><i className="fas fa-circle-minus me-1" aria-hidden="true" />{k('avoid')}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.key}>
                <th scope="row"><i className={`fas ${r.icon} me-2`} aria-hidden="true" />{k(r.key)}</th>
                {/* On phones the column headers are hidden, so each cell carries its own icon and label. */}
                <td className="kit-best"><span className="kit-td-label"><i className="fas fa-circle-check me-1" aria-hidden="true" />{k('best')}: </span>{r.best}</td>
                <td className="kit-avoid"><span className="kit-td-label"><i className="fas fa-circle-minus me-1" aria-hidden="true" />{k('avoid')}: </span>{r.avoid}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="kit-note mt-3 mb-1">
          <i className="fas fa-circle-dot me-1" aria-hidden="true" />
          {sign.planet !== kit.ruler ? k('tradRulerModern', { planet: ruler, modern: terms(`planets.${sign.planet}`) }) : k('tradRuler', { planet: ruler })}
          {kit.fallback && <> {k('fallbackNote')}</>}
        </p>
        <p className="kit-note mb-0"><i className="fas fa-circle-info me-1" aria-hidden="true" />{k('gemNote')}</p>
      </div>
    </section>
  )
}
