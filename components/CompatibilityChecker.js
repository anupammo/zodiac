'use client'
import { useState } from 'react'
import { useTranslations, useLocale } from 'next-intl'
import { getAllSigns } from '@/lib/zodiacData'
import SignGlyph from '@/components/SignGlyph'

const compatibilityMatrix = {
  aries:       { aries: 55, taurus: 45, gemini: 85, cancer: 50, leo: 95, virgo: 55, libra: 70, scorpio: 65, sagittarius: 90, capricorn: 50, aquarius: 80, pisces: 65 },
  taurus:      { aries: 45, taurus: 75, gemini: 55, cancer: 90, leo: 60, virgo: 95, libra: 70, scorpio: 80, sagittarius: 50, capricorn: 95, aquarius: 55, pisces: 85 },
  gemini:      { aries: 85, taurus: 55, gemini: 65, cancer: 55, leo: 85, virgo: 60, libra: 95, scorpio: 55, sagittarius: 80, capricorn: 55, aquarius: 90, pisces: 60 },
  cancer:      { aries: 50, taurus: 90, gemini: 55, cancer: 70, leo: 65, virgo: 80, libra: 55, scorpio: 95, sagittarius: 50, capricorn: 80, aquarius: 50, pisces: 95 },
  leo:         { aries: 95, taurus: 60, gemini: 85, cancer: 65, leo: 65, virgo: 60, libra: 85, scorpio: 65, sagittarius: 95, capricorn: 55, aquarius: 75, pisces: 65 },
  virgo:       { aries: 55, taurus: 95, gemini: 60, cancer: 80, leo: 60, virgo: 70, libra: 60, scorpio: 85, sagittarius: 55, capricorn: 90, aquarius: 60, pisces: 75 },
  libra:       { aries: 70, taurus: 70, gemini: 95, cancer: 55, leo: 85, virgo: 60, libra: 65, scorpio: 65, sagittarius: 85, capricorn: 60, aquarius: 95, pisces: 70 },
  scorpio:     { aries: 65, taurus: 80, gemini: 55, cancer: 95, leo: 65, virgo: 85, libra: 65, scorpio: 75, sagittarius: 60, capricorn: 90, aquarius: 55, pisces: 95 },
  sagittarius: { aries: 90, taurus: 50, gemini: 80, cancer: 50, leo: 95, virgo: 55, libra: 85, scorpio: 60, sagittarius: 70, capricorn: 55, aquarius: 90, pisces: 65 },
  capricorn:   { aries: 50, taurus: 95, gemini: 55, cancer: 80, leo: 55, virgo: 90, libra: 60, scorpio: 90, sagittarius: 55, capricorn: 70, aquarius: 65, pisces: 80 },
  aquarius:    { aries: 80, taurus: 55, gemini: 90, cancer: 50, leo: 75, virgo: 60, libra: 95, scorpio: 55, sagittarius: 90, capricorn: 65, aquarius: 70, pisces: 65 },
  pisces:      { aries: 65, taurus: 85, gemini: 60, cancer: 95, leo: 65, virgo: 75, libra: 70, scorpio: 95, sagittarius: 65, capricorn: 80, aquarius: 65, pisces: 75 },
}

function subscoresFor(score, a, b) {
  const key = [a, b].sort().join('|')
  let h = 0
  for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) >>> 0
  const offset = (n) => ((h >>> n) % 11) - 5 // -5…+5
  const clamp = (v) => Math.max(0, Math.min(100, v))
  return { love: clamp(score + offset(0)), friendship: clamp(score + offset(4)), work: clamp(score + offset(8)) }
}

function getCompatibilityLabel(score) {
  if (score >= 90) return { labelKey: 'soulmates', color: '#d4af37' }
  if (score >= 80) return { labelKey: 'excellent', color: '#2ecc71' }
  if (score >= 70) return { labelKey: 'veryGood', color: '#3498db' }
  if (score >= 60) return { labelKey: 'good', color: '#9b59b6' }
  if (score >= 50) return { labelKey: 'moderate', color: '#e67e22' }
  return { labelKey: 'challenging', color: '#e74c3c' }
}

export default function CompatibilityChecker({ preselected }) {
  const t = useTranslations('compatibility')
  const locale = useLocale()
  const signs = getAllSigns(locale)
  const [sign1, setSign1] = useState(preselected || '')
  const [sign2, setSign2] = useState('')
  const [result, setResult] = useState(null)

  const handleCheck = () => {
    if (!sign1 || !sign2) return
    // Sub-scores are a fixed offset per sign pair, so the same two signs always give the same result.
    setResult(matchFor(sign1, sign2))
  }

  const sign1Data = signs.find(s => s.slug === sign1)
  const sign2Data = signs.find(s => s.slug === sign2)

  return (
    <div>
      <div className="row g-4 mb-4">
        {[
          { value: sign1, setter: setSign1, label: t('yourSign') },
          { value: sign2, setter: setSign2, label: t('partnerSign') },
        ].map(({ value, setter, label }, idx) => (
          <div className="col-12 col-md-5" key={idx}>
            <label className="form-label-cosmic d-block mb-2" htmlFor={`compat-sign-${idx}`}>
              <i className={idx === 0 ? 'fas fa-user me-2' : 'fas fa-heart me-2'} style={{ color: 'var(--color-gold)' }} aria-hidden="true" />
              {label}
            </label>
            <select
              id={`compat-sign-${idx}`}
              className="form-select form-control-cosmic"
              value={value}
              onChange={(e) => { setter(e.target.value); setResult(null) }}
              aria-label={label}
            >
              <option value="">{t('selectSign')}</option>
              {signs.map(s => (
                <option key={s.slug} value={s.slug}>{s.emoji} {s.name}</option>
              ))}
            </select>
          </div>
        ))}

        <div className="col-12 col-md-2 d-flex align-items-end justify-content-center">
          <div className="text-center mb-1" style={{ color: 'var(--color-gold)', fontSize: '1.5rem' }}>✦</div>
        </div>
      </div>

      <button
        type="button"
        className="btn btn-gold w-100 py-3"
        onClick={handleCheck}
        disabled={!sign1 || !sign2}
        style={{ fontSize: '1rem' }}
      >
        <i className="fas fa-heart me-2" aria-hidden="true" />
        {t('check')}
      </button>

      {result && sign1Data && sign2Data && <MatchResult sign1Data={sign1Data} sign2Data={sign2Data} result={result} />}
    </div>
  )
}

/** Score, label colour and sub-scores for a pair of sign slugs (same in either order). */
export function matchFor(a, b) {
  const score = compatibilityMatrix[a]?.[b] ?? 65
  return { score, ...getCompatibilityLabel(score), subscores: subscoresFor(score, a, b) }
}

export function MatchResult({ sign1Data, sign2Data, result, names }) {
  const t = useTranslations('compatibility')
  const subscores = result.subscores
  return (
    <div className="result-card mt-4 p-4" role="status" aria-live="polite">
      <div className="d-flex justify-content-center align-items-center gap-4 mb-4">
        <div className="text-center">
          <SignGlyph sign={sign1Data} size={64} className="mb-1" />
          <div style={{ fontFamily: 'var(--font-heading)', color: 'var(--color-text-primary)' }}>{sign1Data.name}</div>
          {names?.[0] && <div className="small muted">{names[0]}</div>}
        </div>
        <div style={{ color: '#e74c3c', fontSize: '2rem' }}>♥</div>
        <div className="text-center">
          <SignGlyph sign={sign2Data} size={64} className="mb-1" />
          <div style={{ fontFamily: 'var(--font-heading)', color: 'var(--color-text-primary)' }}>{sign2Data.name}</div>
          {names?.[1] && <div className="small muted">{names[1]}</div>}
        </div>
      </div>

      <div className="text-center mb-3">
        <div style={{ fontSize: '3rem', fontFamily: 'var(--font-heading)', color: result.color, fontWeight: 700 }}>
          {result.score}%
        </div>
        <div style={{ color: result.color, fontWeight: 700, fontSize: '1.1rem' }}>{t(result.labelKey)}</div>
      </div>

      <div className="compatibility-meter mb-2">
        <div className="compatibility-fill" style={{ width: `${result.score}%` }} />
      </div>

      {subscores && (
        <div className="row g-3 mt-3">
          {[
            { icon: 'fa-heart', label: t('love'), score: subscores.love },
            { icon: 'fa-users', label: t('friendship'), score: subscores.friendship },
            { icon: 'fa-briefcase', label: t('work'), score: subscores.work },
          ].map(({ icon, label, score: s }) => (
            <div className="col-4" key={label}>
              <div className="text-center p-3" style={{ background: 'rgba(212,175,55,0.05)', borderRadius: 12, border: '1px solid rgba(212,175,55,0.15)' }}>
                <i className={`fas ${icon} mb-2 d-block`} style={{ color: 'var(--color-gold)' }} aria-hidden="true" />
                <div style={{ fontWeight: 700, color: 'var(--color-text-primary)' }}>{s}%</div>
                <div style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>{label}</div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
