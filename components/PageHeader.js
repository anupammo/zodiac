import StarField from '@/components/StarField'
import Breadcrumbs from '@/components/Breadcrumbs'
import PageDates from '@/components/PageDates'

// One header for every content page (plan 4.1). The breadcrumb always comes
// first; its BreadcrumbList JSON-LD still comes from pageGraph() with the same
// `crumbs`.
//   size="large"   marketing pages (Signs, Compatibility): big, centred, shimmer allowed
//   size="compact" tool and reading pages: smaller, start-aligned, no shimmer
//   band={false}   no starry band, for headers inside an .app-shell screen
//   stars          starfield density for the band: 'sparse' (default) or 'dense'
//   dates          only on article-like pages (signs/[slug], eclipse, legal pages)
export default function PageHeader({
  crumbs, eyebrow, eyebrowIcon, title, subtitle, dates,
  size = 'compact', align, band = true, width, stars = 'sparse', id, as: Tag = 'header', children,
}) {
  const center = (align || (size === 'large' ? 'center' : 'start')) === 'center'
  const cls = ['page-header', `page-header-${size}`, center && 'is-center', !band && 'is-plain'].filter(Boolean).join(' ')
  const inner = (
    <>
      {crumbs && <Breadcrumbs crumbs={crumbs} />}
      {eyebrow && (
        <p className="eyebrow">
          {eyebrowIcon && <i className={`fas ${eyebrowIcon} me-2`} aria-hidden="true" />}
          {eyebrow}
        </p>
      )}
      <h1 className="page-title" id={id}>{title}</h1>
      {subtitle && <p className="page-subtitle">{subtitle}</p>}
      {dates && <PageDates dates={dates} />}
      {children}
    </>
  )
  if (!band) return <Tag className={cls}>{inner}</Tag>
  return (
    <Tag className={cls}>
      <StarField density={stars} />
      <div className="container" style={width ? { maxWidth: width } : undefined}>{inner}</div>
    </Tag>
  )
}
