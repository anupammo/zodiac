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
        <div className="kit-match-why">{k(`aspectName.${row.aspect}`)} · {c(`elements.${row.elements[0]}`)} + {c(`elements.${row.elements[1]}`)}</div>
        <div className="kit-match-why">{c(`aspect.${row.aspect}`)}</div>
      </div>
      <Link href={`/compatibility?a=${me.slug}&b=${s.slug}`} prefetch={false} className="kit-match-check" aria-label={k('matchCheckLabel', { a: me.name, b: s.name })}>
        {k('matchCheck')}<span aria-hidden="true"> →</span>
      </Link>
    </li>
  )
}

export default function Matches({ sign }) {
  const k = useTranslations('kit')
  const t = useTranslations('sign')
  const locale = useLocale()
  const m = signMatches(sign.slug)
  return (
    <div className="cosmic-card p-4 mb-4">
      <h2 className="kit-side-h"><i className="fas fa-heart me-2" aria-hidden="true" />{k('matchesBest')}</h2>
      <ul className="kit-matches">{m.best.map((r) => <Row key={r.slug} me={sign} row={r} locale={locale} />)}</ul>
      <h2 className="kit-side-h mt-4"><i className="fas fa-scale-unbalanced me-2" aria-hidden="true" />{k('matchesHard')}</h2>
      <p className="kit-note mb-2">{k('matchesHardHint')}</p>
      <ul className="kit-matches">{m.hard.map((r) => <Row key={r.slug} me={sign} row={r} locale={locale} />)}</ul>
      <Link href="/compatibility" className="btn btn-outline-cosmic btn-sm w-100 mt-3">{t('fullChart')}</Link>
    </div>
  )
}
