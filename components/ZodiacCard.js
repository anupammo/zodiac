import { useTranslations } from 'next-intl'
import { Link } from '@/i18n/navigation'
import SignGlyph, { ElementIcon } from '@/components/SignGlyph'

export default function ZodiacCard({ sign }) {
  const terms = useTranslations('terms')
  // Tinted by element (.sign-card.el-* in globals.css); Fire for anything unknown.
  const tint = ['Earth', 'Air', 'Water'].includes(sign.element) ? sign.element.toLowerCase() : 'fire'

  return (
    <Link href={`/signs/${sign.slug}`} className={`sign-card p-3 p-md-4 h-100 el-${tint}`}>
      <div className="text-center">
        <SignGlyph sign={sign} size={72} className="sign-art" />
        <h3 className="sign-name mb-1">{sign.name}</h3>
        <div className="sign-dates mb-2">{sign.dates.tropical}</div>
        <div className="d-flex justify-content-center gap-1 flex-wrap">
          <span
            className={`element-badge element-${sign.element.toLowerCase()}`}
          >
            <ElementIcon element={sign.element} className="me-1" />
            {terms(`elements.${sign.element}`)}
          </span>
        </div>
        <p
          className="mt-2 mb-0 sign-card-traits"
        >
          {sign.traits.positive.slice(0, 3).join(' · ')}
        </p>
      </div>
    </Link>
  )
}
