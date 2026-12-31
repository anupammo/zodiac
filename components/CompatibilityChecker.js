'use client'
import { useState, useEffect } from 'react'
import { useTranslations, useLocale } from 'next-intl'
import { getAllSigns } from '@/lib/zodiacData'
import SignGlyph from '@/components/SignGlyph'
import { matchFor } from '@/lib/compat'
import { getMySign } from '@/lib/mySign'

export { matchFor }

export default function CompatibilityChecker({ preselected }) {
  const t = useTranslations('compatibility')
  const locale = useLocale()
  const signs = getAllSigns(locale)
  const [sign1, setSign1] = useState(preselected || '')
  const [sign2, setSign2] = useState('')
  const [result, setResult] = useState(null)
  // Deep links from sign pages (/compatibility?a=leo&b=aries) fill both signs and show the
  // result at once; otherwise sign 1 falls back to the visitor's remembered sign. Read on
  // the client, so the page stays static.
  useEffect(() => {
    const q = new URLSearchParams(window.location.search)
    const ok = (s) => signs.some((x) => x.slug === s)
    const a = q.get('a'), b = q.get('b')
    if (ok(a) && ok(b)) { setSign1(a); setSign2(b); setResult(matchFor(a, b)); return }
    if (ok(a)) { setSign1(a); return }
    if (!preselected) { const mine = getMySign(); if (mine) setSign1(mine) }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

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
              <i className={idx === 0 ? 'fas fa-user me-2 text-gold' : 'fas fa-heart me-2 text-gold'} aria-hidden="true" />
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
          <div className="text-center mb-1 compat-star">✦</div>
        </div>
      </div>

      <button
        type="button"
        className="btn btn-gold w-100 py-3 fs-body"
        onClick={handleCheck}
        disabled={!sign1 || !sign2}
      >
        <i className="fas fa-heart me-2" aria-hidden="true" />
        {t('check')}
      </button>

      {result && sign1Data && sign2Data && <MatchResult sign1Data={sign1Data} sign2Data={sign2Data} result={result} />}
    </div>
  )
}

export function MatchResult({ sign1Data, sign2Data, result, names }) {
  const t = useTranslations('compatibility')
  const subscores = result.subscores
  return (
    <div className="result-card mt-4 p-4" role="status" aria-live="polite">
      <div className="d-flex justify-content-center align-items-center gap-4 mb-4">
        <div className="text-center">
          <SignGlyph sign={sign1Data} size={64} className="mb-1" />
          <div className="match-name">{sign1Data.name}</div>
          {names?.[0] && <div className="small muted">{names[0]}</div>}
        </div>
        <div className="match-heart">♥</div>
        <div className="text-center">
          <SignGlyph sign={sign2Data} size={64} className="mb-1" />
          <div className="match-name">{sign2Data.name}</div>
          {names?.[1] && <div className="small muted">{names[1]}</div>}
        </div>
      </div>

      <div className="text-center mb-3" style={{ '--tone': result.color }}>
        <div className="match-score">
          {result.score}%
        </div>
        <div className="match-label">{t(result.labelKey)}</div>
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
              <div className="text-center p-3 stat-tile">
                <i className={`fas ${icon} mb-2 d-block text-gold`} aria-hidden="true" />
                <div className="stat-tile-value">{s}%</div>
                <div className="stat-tile-label">{label}</div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
