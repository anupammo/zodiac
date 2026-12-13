'use client'
import { useEffect, useRef, useState } from 'react'
import { useTranslations, useLocale } from 'next-intl'
import { actions } from '@/lib/wellness/store'
import { ageOn, ageGroup, baseTargets, TASKS } from '@/lib/wellness/engine'
import Icon3D from '@/components/Icon3D'
import { COLORS } from './shared'
import { useWellness } from '@/lib/wellness/store'
import { COUNTRIES, STATES, countryName, guessCountry } from '@/lib/wellness/regional'
import { CITIES, cityName } from '@/lib/astro/places'

const RELATIONS = ['self', 'partner', 'child', 'parent', 'grandparent', 'sibling', 'other']
const REL_KEY = { self: 'relSelf', partner: 'relPartner', child: 'relChild', parent: 'relParent', grandparent: 'relGrandparent', sibling: 'relSibling', other: 'relOther' }

/**
 * Add / edit a family member in a native <dialog>.
 * Collects only what the daily goals need (data minimisation): no sex, no medical history.
 */
export default function MemberSheet({ open, member, isFirst, onClose }) {
  const t = useTranslations('app')
  const tasksT = useTranslations('tasks')
  const finder = useTranslations('finder')
  const reg = useTranslations('regional')
  const all = useWellness()
  const locale = useLocale()
  const ref = useRef(null)
  const blank = { name: '', relation: isFirst ? 'self' : 'child', dob: '', system: locale === 'en' ? 'tropical' : 'sidereal', activity: 'moderate', heightCm: '', weightKg: '', color: COLORS[0], hidden: [], country: '', state: '', birthTime: '', birthCity: '' }
  const [form, setForm] = useState(blank)

  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (open) {
      // New profiles inherit the family's location, else a guess from the phone's timezone.
      const first = all?.members?.[0]
      setForm(member ? { ...blank, ...member, heightCm: member.heightCm ?? '', weightKg: member.weightKg ?? '', country: member.country || '', state: member.state || '', birthTime: member.birthTime || '', birthCity: member.birthCity || '' }
        : { ...blank, color: COLORS[Math.floor(Math.random() * COLORS.length)], country: first?.country || guessCountry(), state: first?.state || '' })
      if (!d.open) d.showModal()
    } else if (d.open) d.close()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, member])

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }))
  const age = form.dob ? ageOn(form.dob) : null
  const group = ageGroup(age)
  const applicable = form.dob ? Object.keys(baseTargets({ ...form, hidden: [] })) : []
  const today = new Date()
  const maxDob = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`

  const submit = (e) => {
    e.preventDefault()
    const data = {
      name: form.name.trim(), relation: form.relation, dob: form.dob, system: form.system, color: form.color,
      activity: form.activity, hidden: form.hidden.filter((id) => applicable.includes(id)),
      country: form.country || null, state: STATES[form.country] ? form.state || null : null,
      heightCm: form.heightCm ? Number(form.heightCm) : null, weightKg: form.weightKg ? Number(form.weightKg) : null,
      birthTime: /^([01]\d|2[0-3]):[0-5]\d$/.test(form.birthTime) ? form.birthTime : null, birthCity: form.birthCity || null,
    }
    if (member) actions.updateMember(member.id, data)
    else { const id = actions.addMember(data); if (id) actions.setActive(id) }
    onClose?.(true)
  }

  return (
    <dialog ref={ref} className="sheet" onClose={() => onClose?.(false)} aria-labelledby="member-sheet-title">
      <form onSubmit={submit}>
        <div className="d-flex align-items-center gap-3 mb-3">
          <Icon3D name="family" size={48} />
          <h2 id="member-sheet-title" className="app-section-title m-0">{member ? t('editMember') : t('addMember')}</h2>
        </div>

        <div className="row g-3">
          <div className="col-sm-7">
            <label htmlFor="m-name">{t('fieldName')}</label>
            <input id="m-name" className="form-control" required maxLength={40} value={form.name} onChange={set('name')} autoComplete="off" />
          </div>
          <div className="col-sm-5">
            <label htmlFor="m-rel">{t('fieldRelation')}</label>
            <select id="m-rel" className="form-select" value={form.relation} onChange={set('relation')}>
              {RELATIONS.map((r) => <option key={r} value={r}>{t(REL_KEY[r])}</option>)}
            </select>
          </div>
          <div className="col-sm-6">
            <label htmlFor="m-dob">{t('fieldDob')}</label>
            <input id="m-dob" type="date" className="form-control" required max={maxDob} min="1900-01-01" value={form.dob} onChange={set('dob')} aria-describedby="m-dob-hint" />
            <small id="m-dob-hint" className="muted">{t('dobHint')}</small>
          </div>
          <fieldset className="col-sm-6">
            <legend className="form-legend">{t('fieldSystem')}</legend>
            <div className="d-flex gap-2">
              {['tropical', 'sidereal'].map((s) => (
                <label key={s} className="choice">
                  <input type="radio" name="system" value={s} checked={form.system === s} onChange={set('system')} /> {finder(s)}
                </label>
              ))}
            </div>
          </fieldset>

          <div className="col-sm-6">
            <label htmlFor="m-btime">{t('fieldBirthTime')} <span className="muted">({t('optional')})</span></label>
            <input id="m-btime" type="time" className="form-control" value={form.birthTime} onChange={set('birthTime')} aria-describedby="m-birth-hint" />
          </div>
          <div className="col-sm-6">
            <label htmlFor="m-bcity">{t('fieldBirthCity')} <span className="muted">({t('optional')})</span></label>
            <select id="m-bcity" className="form-select" value={form.birthCity} onChange={set('birthCity')} aria-describedby="m-birth-hint">
              <option value="">—</option>
              {CITIES.map((c) => <option key={c.id} value={c.id}>{cityName(c, locale)}</option>)}
            </select>
          </div>
          <small id="m-birth-hint" className="muted col-12 mt-1">{t('birthHint')}</small>

          {(group === 'adult' || group === 'senior') && (
            <div className="col-12">
              <label htmlFor="m-act">{t('fieldActivity')}</label>
              <select id="m-act" className="form-select" value={form.activity} onChange={set('activity')}>
                <option value="low">{t('actLow')}</option>
                <option value="moderate">{t('actModerate')}</option>
                <option value="high">{t('actHigh')}</option>
              </select>
            </div>
          )}

          <div className="col-sm-6">
            <label htmlFor="m-country">{reg('fieldCountry')} <span className="muted">({t('optional')})</span></label>
            <select id="m-country" className="form-select" value={form.country} onChange={(e) => setForm((f) => ({ ...f, country: e.target.value, state: '' }))} aria-describedby="m-loc-hint">
              <option value="">{reg('chooseCountry')}</option>
              {COUNTRIES.map((c) => <option key={c} value={c}>{c === 'OTHER' ? reg('otherCountry') : countryName(c, locale)}</option>)}
            </select>
          </div>
          {STATES[form.country] && (
            <div className="col-sm-6">
              <label htmlFor="m-state">{reg('fieldState')}</label>
              <select id="m-state" className="form-select" value={form.state} onChange={set('state')}>
                <option value="">{reg('chooseState')}</option>
                {STATES[form.country].map((s) => <option key={s[0]} value={s[0]}>{s[{ en: 1, hi: 2, bn: 3 }[locale] || 1]}</option>)}
              </select>
            </div>
          )}
          <small id="m-loc-hint" className="muted col-12 mt-1">{reg('locationHint')}</small>

          <div className="col-6">
            <label htmlFor="m-h">{t('fieldHeight')} <span className="muted">({t('optional')})</span></label>
            <input id="m-h" type="number" inputMode="decimal" min="40" max="250" step="0.5" className="form-control" value={form.heightCm} onChange={set('heightCm')} />
          </div>
          <div className="col-6">
            <label htmlFor="m-w">{t('fieldWeight')} <span className="muted">({t('optional')})</span></label>
            <input id="m-w" type="number" inputMode="decimal" min="2" max="300" step="0.1" className="form-control" value={form.weightKg} onChange={set('weightKg')} />
          </div>

          <fieldset className="col-12">
            <legend className="form-legend">{t('fieldColor')}</legend>
            <div className="swatches" role="radiogroup">
              {COLORS.map((c) => (
                <button key={c} type="button" role="radio" aria-checked={form.color === c} aria-label={c} className="swatch" style={{ background: c }} onClick={() => setForm((f) => ({ ...f, color: c }))} />
              ))}
            </div>
          </fieldset>

          {applicable.length > 0 && (
            <fieldset className="col-12">
              <legend className="form-legend">{t('fieldTasks')}</legend>
              <div className="d-flex flex-wrap gap-2">
                {applicable.map((id) => {
                  const on = !form.hidden.includes(id)
                  return (
                    <label key={id} className={`task-toggle ${on ? 'on' : ''}`}>
                      <input type="checkbox" checked={on} onChange={() => setForm((f) => ({ ...f, hidden: on ? [...f.hidden, id] : f.hidden.filter((x) => x !== id) }))} />
                      <Icon3D name={TASKS[id].icon} size={22} /> {tasksT(`${id}.name`)}
                    </label>
                  )
                })}
              </div>
            </fieldset>
          )}
        </div>

        <div className="d-flex justify-content-end gap-2 mt-4">
          <button type="button" className="btn btn-outline-cosmic px-4" onClick={() => onClose?.(false)}>{t('cancel')}</button>
          <button type="submit" className="btn btn-gold px-4" style={{ color: '#1a0533' }}>{t('save')}</button>
        </div>
      </form>
    </dialog>
  )
}
