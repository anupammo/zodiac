import { Link } from '@/i18n/navigation'

// Grouped list of navigation rows (icon, title, optional one-line subtitle,
// chevron), on the one card material. Works in server and client components.
export default function ListRows({ rows, label, labelledBy, className = '' }) {
  return (
    <ul className={`list-rows glass ${className}`} aria-label={label} aria-labelledby={labelledBy}>
      {rows.map(({ href, icon, title, subtitle }) => (
        <li key={href}>
          <Link href={href} className="list-row">
            <span className="list-row-icon" aria-hidden="true"><i className={`fas ${icon}`} /></span>
            <span className="list-row-text">
              <span className="list-row-title">{title}</span>
              {subtitle && <span className="list-row-sub">{subtitle}</span>}
            </span>
            <i className="fas fa-chevron-right list-row-chevron" aria-hidden="true" />
          </Link>
        </li>
      ))}
    </ul>
  )
}
