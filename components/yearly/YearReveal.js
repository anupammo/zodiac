'use client'
// The yearly hub's result card (docs/YEARLY_2027.md "Hub"): after the wheel lands on the
// visitor's sign (lib/heroReveal.js markLanded), the sign's 2027 at a glance: headline,
// three lines, best and pace-yourself months, the energy strip and the way to the full
// page. Switching the zodiac toggle swaps to the other system's card. All 24 cards are a
// prop (computed at build time), so nothing is fetched. The slot keeps its height from
// the first paint (skeleton lines), so the card arriving moves nothing.
import { useSyncExternalStore } from 'react'
import { Link } from '@/i18n/navigation'
import { subscribeReveal, getReveal, getServerReveal, getLanded, getServerLanded, clearReveal } from '@/lib/heroReveal'
import { track } from '@/lib/analytics'
import EnergyStrip from './EnergyStrip'

const SYSTEM = { tropical: 'western', sidereal: 'vedic' }
const fill = (s, v) => String(s || '').replace(/\{(\w+)\}/g, (m, k) => v[k] ?? m)

/**
 * @param {{ cards: { western: Card[], vedic: Card[] }, months: string[],
 *   labels: { eyebrow: string, best: string, pace: string, energy: string, energyHint: string,
 *     prompt: string, grid: string, again: string, moonNote: string, moonLink: string } }} props
 * Card: { slug, name, headline, summary: string[3], best: number[], pace: number[], energy: number[12],
 *   bestText, paceText, read, href, other: { text, href } }
 */
export default function YearReveal({ cards, months, monthLabels, labels }) {
  const me = useSyncExternalStore(subscribeReveal, getReveal, getServerReveal)
  const landed = useSyncExternalStore(subscribeReveal, getLanded, getServerLanded)
  const system = me && SYSTEM[me.system]
  const card = me && landed === me.n ? cards[system]?.find((c) => c.slug === me.slug) : null
  const reading = !!me && !card

  return (
    <section className={`ye-result glass${card ? ' is-on' : ''}${reading ? ' is-reading' : ''}`} id="ye-result" aria-labelledby="ye-result-h" aria-busy={reading || undefined}>
      <p className="ye-result-eyebrow"><i className="fas fa-calendar-days me-2" aria-hidden="true" />{labels.eyebrow}</p>
      {card ? (
        <div className="ye-result-body" key={`${system}-${card.slug}`}>
          <h2 className="ye-result-name" id="ye-result-h">{card.name}</h2>
          <p className="ye-result-headline">{card.headline}</p>
          <ul className="ye-summary">{card.summary.map((s, i) => <li key={i}>{s}</li>)}</ul>
          <dl className="ye-months">
            <div className="ye-months-best"><dt><i className="fas fa-star me-1" aria-hidden="true" />{labels.best}</dt><dd>{card.bestText}</dd></div>
            <div className="ye-months-pace"><dt><i className="fas fa-feather me-1" aria-hidden="true" />{labels.pace}</dt><dd>{card.paceText}</dd></div>
          </dl>
          <EnergyStrip energy={card.energy} months={months} labels={monthLabels} best={card.best} pace={card.pace} label={labels.energy} />
          <p className="ye-hint">{labels.energyHint}</p>
          {system === 'vedic' && (
            <p className="ye-hint ye-moon-note">{fill(labels.moonNote, { sign: card.name })} <Link href="/kundli" prefetch={false}>{labels.moonLink}</Link></p>
          )}
          <div className="ye-result-actions">
            <Link href={card.href} prefetch={false} className="btn btn-gold ye-read" onClick={() => track('yearly_open', card.slug)}>
              {card.read}<span aria-hidden="true"> →</span>
            </Link>
            <Link href={card.other.href} prefetch={false} className="ye-other" onClick={() => track('yearly_switch', `${card.slug}-${system === 'vedic' ? 'western' : 'vedic'}`)}>
              {card.other.text}
            </Link>
            <button type="button" className="ye-again" onClick={clearReveal}><i className="fas fa-rotate-left me-2" aria-hidden="true" />{labels.again}</button>
          </div>
        </div>
      ) : (
        <div className="ye-result-body ye-result-empty">
          <h2 className="visually-hidden" id="ye-result-h">{labels.eyebrow}</h2>
          <div className="ye-skel" aria-hidden="true"><span /><span /><span /><span /><span className="ye-skel-strip" /></div>
          <p className="ye-hint mb-0">{reading ? '\u00a0' : <>{labels.prompt} <a href="#ye-grid">{labels.grid}</a></>}</p>
        </div>
      )}
    </section>
  )
}

/**
 * Under the hub's wheel after a reveal (in place of the home page's caption): "Try another
 * date" and, where the card is below the wheel (phones), a link down to it.
 */
export function YearWheelFoot({ again, see }) {
  return (
    <div className="zw-caption">
      <div className="zw-next">
        <button type="button" className="zw-again" onClick={clearReveal}>
          <i className="fas fa-rotate-left me-2" aria-hidden="true" />{again}
        </button>
        <a href="#ye-result" className="zw-today ye-see">{see}<span aria-hidden="true"> ↓</span></a>
      </div>
    </div>
  )
}
