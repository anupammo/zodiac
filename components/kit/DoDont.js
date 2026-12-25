// A period's do's and don'ts, side by side (stacked on phones). Shared component.
import { useTranslations } from 'next-intl'

export default function DoDont({ data, level = 3 }) {
  const c = useTranslations('cosmic')
  if (!data) return null
  const H = `h${level}`
  return (
    <div className="row g-3 kit-dodont">
      <div className="col-md-6">
        <div className="kit-list-card h-100">
          <H className="kit-list-title kit-list-do"><i className="fas fa-circle-check me-2" aria-hidden="true" />{c('dos')}</H>
          <ul className="kit-do">
            {data.do.map((x) => <li key={x.id}>{x.text}</li>)}
          </ul>
        </div>
      </div>
      <div className="col-md-6">
        <div className="kit-list-card h-100">
          <H className="kit-list-title kit-list-dont"><i className="fas fa-circle-xmark me-2" aria-hidden="true" />{c('donts')}</H>
          <ul className="kit-dont">
            {data.dont.map((x) => <li key={x.id}>{x.text}</li>)}
          </ul>
        </div>
      </div>
    </div>
  )
}
