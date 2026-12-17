'use client'
import { useTranslations } from 'next-intl'

/**
 * Placeholder shapes shown while on-device data loads, laid out like the screen
 * that replaces them so nothing jumps. The shapes are hidden from assistive tech;
 * one visually hidden status line says what is happening. The soft pulse stops
 * under Reduce Motion (global rule in globals.css).
 */
export default function Skeleton({ variant = 'today', label }) {
  const t = useTranslations('app')
  return (
    <div className="skeleton" data-variant={variant}>
      <p className="visually-hidden" role="status">{label || t('loading')}</p>
      {variant === 'today' ? <TodaySkeleton /> : variant === 'family' ? <FamilySkeleton /> : <CardSkeleton />}
    </div>
  )
}

function CardSkeleton() {
  return (
    <div aria-hidden="true">
      <span className="skeleton-line skeleton-line-lg w-50 mb-3" />
      <span className="skeleton-line w-75" />
      <span className="skeleton-line w-100" />
      <span className="skeleton-line skeleton-line-sm w-50" />
    </div>
  )
}

function FamilySkeleton() {
  return (
    <div aria-hidden="true" className="d-grid gap-3">
      {[0, 1].map((i) => (
        <div key={i} className="glass p-3 p-md-4">
          <div className="d-flex align-items-center gap-3">
            <span className="skeleton-avatar skeleton-block" />
            <div className="flex-grow-1">
              <span className="skeleton-line skeleton-line-lg w-50" />
              <span className="skeleton-line skeleton-line-sm w-75" />
            </div>
          </div>
          <span className="skeleton-line w-100 mt-3" />
          <span className="skeleton-line w-75" />
        </div>
      ))}
    </div>
  )
}

function TodaySkeleton() {
  return (
    <div aria-hidden="true">
      <div className="d-flex align-items-end justify-content-between gap-2 mb-3">
        <div className="flex-grow-1" style={{ maxWidth: 360 }}>
          <span className="skeleton-line skeleton-line-lg w-75" />
          <span className="skeleton-line skeleton-line-sm w-50" />
        </div>
        <span className="skeleton-pill skeleton-pill-lg" />
      </div>
      <div className="d-flex gap-2 mb-3">
        {[0, 1, 2].map((i) => <span key={i} className="skeleton-pill" />)}
      </div>
      <div className="row g-3 mt-1">
        <div className="col-lg-5">
          <div className="glass p-3 p-md-4 h-100">
            <div className="d-flex align-items-center gap-3">
              <span className="skeleton-ring skeleton-block" />
              <div className="flex-grow-1">
                <span className="skeleton-line w-75" />
                <span className="skeleton-line w-50" />
                <span className="skeleton-line w-75" />
              </div>
            </div>
            <div className="row g-2 mt-3">
              <div className="col-6"><span className="skeleton-tile skeleton-block" /></div>
              <div className="col-6"><span className="skeleton-tile skeleton-block" /></div>
            </div>
          </div>
        </div>
        <div className="col-lg-7">
          <div className="glass p-3 p-md-4 h-100">
            <span className="skeleton-line skeleton-line-lg w-50 mb-3" />
            <ul className="task-list">
              {[0, 1, 2, 3, 4].map((i) => (
                <li key={i} className="task">
                  <span className="skeleton-icon skeleton-block" />
                  <span className="task-body">
                    <span className="skeleton-line w-50" />
                    <span className="skeleton-line skeleton-line-sm w-75" />
                  </span>
                  <span className="skeleton-check skeleton-block" />
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </div>
  )
}
