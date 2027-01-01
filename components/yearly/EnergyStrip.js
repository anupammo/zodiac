// The year's "energy" strip: twelve cells, one per month, height and tone from the
// sign-year's relative energy (1-5, lib/yearly/facts.js). No hooks and no state, so the
// server pages and the calculator's result card (a client island) both render it.
// Pure CSS sizing (fixed box, cells scale inside it): no layout shift. The short month
// label is visual only; screen readers hear the full month and its value ('March: 3 of 5').
export default function EnergyStrip({ energy, months, labels, best = [], pace = [], label, hrefFor, values }) {
  return (
    <ol className="ye-strip" aria-label={label}>
      {energy.map((e, m) => {
        const cls = `ye-cell ye-e${e}${best.includes(m) ? ' is-best' : ''}${pace.includes(m) ? ' is-pace' : ''}`
        const inner = <><span className="ye-bar" style={{ '--e': e }} aria-hidden="true" /><span className="ye-m" aria-hidden="true">{labels ? labels[m] : months[m].slice(0, 3)}</span><span className="visually-hidden">{`${months[m]}: ${values ? values[e] : `${e}/5`}`}</span></>
        return <li key={m} className={cls}>{hrefFor ? <a href={hrefFor(m)}>{inner}</a> : inner}</li>
      })}
    </ol>
  )
}
