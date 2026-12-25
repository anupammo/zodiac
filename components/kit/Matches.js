// Best and most challenging matches of a sign (lib/kit/matches.js signMatches), each with
// the checker's % and a one-line reason, linked to the checker pre-filled. Server component.
import { useTranslations, useLocale } from 'next-intl'
import { Link } from '@/i18n/navigation'
import SignGlyph from '@/components/SignGlyph'
import { getSignBySlug } from '@/lib/zodiacData'
import { signMatches } from '@/lib/kit/matches'

function Row({ me, row, locale }) {
  const k = useTranslations('kit')
  const c = useTranslations('cosmic')
  const s = getSignBySlug(row.slug, locale)
  return (
    <li className="kit-match">
      <SignGlyph sign={s} size={40} />
      <div className="kit-match-body">
        <div className="kit-match-top">
          <Link href={`/signs/${s.slug}`} className="kit-match-name">{s.name}</Link>
          <span className="kit-match-pct">{row.score}%</span>
        </div>
        <div className="kit-match-why">{c(`elements.${row.elements[0]}`)} + {c(`elements.${row.elements[1]}`)} · {c(`aspect.${row.aspect}`)}</div>
      </div>
      <Link href={`/compatibility?a=${me.slug}&b=${s.slug}`} prefetch={false} className="kit-match-check" aria-label={k('matchCheckLabel', { a: me.name, b: s.name })}>
        {k('matchCheck')}<span aria-hidden="true"> →</span>
      </Link>
    </li>
  )
}

// A section of the main column (so phones reach it right after Lucky & Avoid).
export default function Matches({ sign, id = 'matches' }) {
  const k = useTranslations('kit')
  const t = useTranslations('sign')
  const locale = useLocale()
  const m = signMatches(sign.slug)
  return (
    <section className="mb-5" aria-labelledby={id}>
      <h2 id={id} className="kit-h2 mb-0"><i className="fas fa-heart me-2" style={{ color: 'var(--color-gold)' }} aria-hidden="true" />{k('matchesTitle')}</h2>
      <div className="section-divider" style={{ margin: '0.5rem 0 1.25rem' }} />
      <div className="cosmic-card p-3 p-md-4">
        <div className="row g-4">
          <div className="col-md-6">
            <h3 className="kit-side-h"><i className="fas fa-circle-check me-2" aria-hidden="true" />{k('matchesBest')}</h3>
            <ul className="kit-matches">{m.best.map((r) => <Row key={r.slug} me={sign} row={r} locale={locale} />)}</ul>
          </div>
          <div className="col-md-6">
            <h3 className="kit-side-h kit-side-hard"><i className="fas fa-scale-unbalanced me-2" aria-hidden="true" />{k('matchesHard')}</h3>
            <p className="kit-note mb-2">{k('matchesHardHint')}</p>
            <ul className="kit-matches">{m.hard.map((r) => <Row key={r.slug} me={sign} row={r} locale={locale} />)}</ul>
          </div>
        </div>
        <Link href="/compatibility" className="btn btn-outline-cosmic btn-sm mt-3">{t('fullChart')}</Link>
      </div>
    </section>
  )
}
