// The "what moves" lines shared by the card (old address) and the move page (new address).
export const ITEM_ICONS = { profiles: 'fa-users', days: 'fa-calendar-days', badges: 'fa-trophy', sign: 'fa-star', kundli: 'fa-om', family: 'fa-people-roof', reminders: 'fa-bell' }

/** [{ key, icon, text }] from a lib/move/data.js summary; `t` is a translator for the move namespace. */
export function itemLines(summary, t) {
  if (!summary) return []
  const out = []
  const add = (key, text) => out.push({ key, icon: ITEM_ICONS[key], text })
  if (summary.profiles) add('profiles', `${t('items.profiles', { count: summary.profiles })}${summary.names?.length ? `: ${summary.names.join(', ')}` : ''}`)
  if (summary.ritualDays) add('days', t('items.days', { count: summary.ritualDays }))
  if (summary.badges) add('badges', t('items.badges', { count: summary.badges }))
  if (summary.sign) add('sign', t('items.sign', { sign: t(`signs.${summary.sign}`) }))
  if (summary.kundli) add('kundli', t('items.kundli'))
  if (summary.family) add('family', t('items.family'))
  if (summary.reminders) add('reminders', t('items.reminders'))
  return out
}

export function ItemList({ lines }) {
  if (!lines.length) return null
  return (
    <ul className="list-unstyled m-0 d-grid gap-2">
      {lines.map((l) => (
        <li key={l.key} className="d-flex align-items-start gap-2">
          <i className={`fas ${l.icon} text-gold mt-1`} style={{ width: 18, textAlign: 'center' }} aria-hidden="true" />
          <span>{l.text}</span>
        </li>
      ))}
    </ul>
  )
}
