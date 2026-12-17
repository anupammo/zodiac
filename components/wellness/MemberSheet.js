'use client'
import { useEffect, useRef, useState } from 'react'
import { useTranslations, useLocale } from 'next-intl'
import { actions } from '@/lib/wellness/store'
import { baseTargets, TASKS } from '@/lib/wellness/engine'
import Icon3D from '@/components/Icon3D'
import ConfirmSheet from '@/components/ConfirmSheet'
import { useAnnounce } from '@/components/LiveRegion'
import { COLORS, COLOR_NAMES } from './shared'
import { useWellness } from '@/lib/wellness/store'
import { COUNTRIES, STATES, countryName, guessCountry } from '@/lib/wellness/regional'
import { CITIES, cityName } from '@/lib/astro/places'

const RELATIONS = ['self', 'partner', 'child', 'parent', 'grandparent', 'sibling', 'other']
const REL_KEY = { self: 'relSelf', partner: 'relPartner', child: 'relChild', parent: 'relParent', grandparent: 'relGrandparent', sibling: 'relSibling', other: 'relOther' }

/**
 * Add / edit a family member in a native <dialog>.
 * Collects only what the birth chart and daily guidance need (data minimisation).
 */
export default function MemberSheet({ open, member, isFirst, onClose }) {
  const t = useTranslations('app')
  const tasksT = useTranslations('tasks')
  const finder = useTranslations('finder')
  const reg = useTranslations('regional')
  const all = useWellness()
  const locale = useLocale()
  const announce = useAnnounce()
  const ref = useRef(null)
  const headingRef = useRef(null)
  const nameRef = useRef(null)
  const initial = useRef(null)
  const blank = { name: '', relation: isFirst ? 'self' : 'child', dob: '', system: locale === 'en' ? 'tropical' : 'sidereal', color: COLORS[0], hidden: [], country: '', state: '', birthTime: '', birthCity: '' }
  const [form, setForm] = useState(blank)
  const [confirm, setConfirm] = useState(null) // 'discard' | 'remove' | null

  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (open) {
      // New profiles inherit the family's location, else a guess from the phone's timezone.
      const first = all?.members?.[0]
      const init = member ? { ...blank, ...member, country: member.country || '', state: member.state || '', birthTime: member.birthTime || '', birthCity: member.birthCity || '' }
        : { ...blank, color: COLORS[Math.floor(Math.random() * COLORS.length)], country: first?.country || guessCountry(), state: first?.state || '' }
      initial.current = init
      setForm(init)
      if (!d.open) {
        d.showModal()
        // Editing starts at the title (nothing to retype); adding starts in Name, but only where
        // there is a keyboard, so a phone does not cover half the sheet with one straight away.
        if (member) headingRef.current?.focus()
        else if (window.matchMedia('(pointer: fine)').matches) nameRef.current?.focus()
        else headingRef.current?.focus()
      }
    } else if (d.open) d.close()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, member])

  const dirty = open && initial.current !== null && JSON.stringify(form) !== JSON.stringify(initial.current)
  // Cancel, Escape and a tap outside all come here: a clean sheet closes, an edited one asks first.
  const requestClose = () => { if (dirty) setConfirm('discard'); else onClose?.(false) }
  const onCancel = (e) => { if (dirty) { e.preventDefault(); setConfirm('discard') } }
  const onBackdrop = (e) => {
    const d = ref.current
    if (e.target !== d) return
    const r = d.getBoundingClientRect()
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) requestClose()
  }

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }))
  const applicable = form.dob ? Object.keys(baseTargets({ ...form, hidden: [] })) : []
  const today = new Date()
  const maxDob = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`

  const submit = (e) => {
    e.preventDefault()
    const data = {
      name: form.name.trim(), relation: form.relation, dob: form.dob, system: form.system, color: form.color,
      hidden: form.hidden.filter((id) => applicable.includes(id)),
      country: form.country || null, state: STATES[form.country] ? form.state || null : null,
      birthTime: /^([01]\d|2[0-3]):[0-5]\d$/.test(form.birthTime) ? form.birthTime : null, birthCity: form.birthCity || null,
    }
    if (member) actions.updateMember(member.id, data)
    else { const id = actions.addMember(data); if (id) actions.setActive(id) }
    initial.current = form
    onClose?.(true)
  }
  const remove = () => {
    actions.removeMember(member.id)
    announce(t('memberRemoved', { name: member.name }))
    initial.current = null
    onClose?.(true)
  }
  const title = member ? t('editMember') : t('addMember')

  return (
    <>
    <dialog ref={ref} className="sheet member-sheet" onClose={() => onClose?.(false)} onCancel={onCancel} onClick={onBackdrop} aria-labelledby="member-sheet-title">
      <header className="sheet-header">
        <button type="button" className="sheet-header-btn" onClick={requestClose}>{t('cancel')}</button>
        <h2 id="member-sheet-title" ref={headingRef} tabIndex={-1} className="sheet-title">{title}</h2>
        <button type="submit" form="member-form" className="sheet-header-btn sheet-header-save">{t('save')}</button>
      </header>
      <form id="member-form" onSubmit={submit}>
        <div className="row g-3">
          <div className="col-sm-7">
            <label htmlFor="m-name">{t('fieldName')}</label>
            <input id="m-name" ref={nameRef} className="form-control" required maxLength={40} value={form.name} onChange={set('name')} autoComplete="off" />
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

          <fieldset className="col-12">
            <legend className="form-legend">{t('fieldColor')}</legend>
            {/* Native radios: one Tab stop, arrow keys move the choice, each named by its colour. */}
            <div className="swatches">
              {COLORS.map((c, i) => (
                <span key={c}>
                  <input type="radio" className="visually-hidden" name="m-color" id={`m-color-${i}`} value={c}
                    checked={form.color === c} onChange={() => setForm((f) => ({ ...f, color: c }))} />
                  <label htmlFor={`m-color-${i}`} className="swatch" style={{ background: c }} title={t(`colors.${COLOR_NAMES[i]}`)}>
                    <span className="visually-hidden">{t(`colors.${COLOR_NAMES[i]}`)}</span>
                  </label>
                </span>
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

        {member && (
          <button type="button" className="sheet-remove-row" onClick={() => setConfirm('remove')}>
            <i className="fas fa-trash" aria-hidden="true" />{t('removeRow')}
          </button>
        )}
      </form>
    </dialog>
    <ConfirmSheet open={confirm === 'discard'} title={t('discardTitle')} message={t('discardText')}
      confirmLabel={t('discard')} cancelLabel={t('keepEditing')}
      onConfirm={() => { initial.current = null; onClose?.(false) }} onClose={() => setConfirm(null)} />
    {member && (
      <ConfirmSheet open={confirm === 'remove'} title={t('removeTitle', { name: member.name })}
        message={member.relation === 'self' ? t('removeSelfConfirm') : t('removeConfirm')}
        confirmLabel={t('removeAction')} onConfirm={remove} onClose={() => setConfirm(null)} />
    )}
    </>
  )
}
