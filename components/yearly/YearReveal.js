'use client'
// The yearly hub's result card (docs/YEARLY_2027.md "Hub"): after the wheel lands on the
// visitor's sign (lib/heroReveal.js markLanded), the sign's 2027 at a glance: headline,
// three lines, best and pace-yourself months, the energy strip and the way to the full
// page. Switching the zodiac toggle swaps to the other system's card. All 24 cards are a
// prop (computed at build time), so nothing is fetched. The slot keeps its height from
// the first paint, so the card arriving moves nothing: before any date it holds the twelve
// signs as links (for visitors who know theirs), skeleton lines only while the wheel turns.
// When a card lands, a status line tells screen readers it is there.
// A Vedic (sidereal) card also offers to save the visitor's sign, as the home hero does: the
// saved sign is Western everywhere (lib/mySign.js), so it is the Western sign of the same birth
// date, by name ("Save Western sign: Aries" under Meena; RevealSignButton), and the card's
// Western link goes to that same sign ("Read the Western Aries horoscope"). Western cards keep
// their actions as they were (the Western sign pages' YearCta has Remember).
import { useSyncExternalStore } from 'react'
import { Link } from '@/i18n/navigation'
import { subscribeReveal, getReveal, getServerReveal, getLanded, getServerLanded, clearReveal } from '@/lib/heroReveal'
import { track } from '@/lib/analytics'
import { RevealSignButton } from '@/components/kit/MySignButton'
import EnergyStrip from './EnergyStrip'

const SYSTEM = { tropical: 'western', sidereal: 'vedic' }
const fill = (s, v) => String(s || '').replace(/\{(\w+)\}/g, (m, k) => v[k] ?? m)

/**
 * @param {{ cards: { western: Card[], vedic: Card[] }, months: string[],
 *   labels: { eyebrow: string, best: string, pace: string, energy: string, energyHint: string,
 *     again: string, moonNote: string, moonLink: string,
 *     ready: string ('{sign}: … ready below'), pick: string },
 *   chips: { slug, name, href, img }[] (this hub's twelve sign pages),
 *   energyValues: string[6] (the strip's spoken value by energy, '3 of 5') }} props
 * Card: { slug, name, headline, summary: string[3], best: number[], pace: number[], energy: number[12],
 *   bestText, paceText, read, href, other: { text, href } }
 */
export default function YearReveal({ cards, months, monthLabels, labels, chips = [], energyValues }) {
  const me = useSyncExternalStore(subscribeReveal, getReveal, getServerReveal)
  const landed = useSyncExternalStore(subscribeReveal, getLanded, getServerLanded)
  const system = me && SYSTEM[me.system]
  const card = me && landed === me.n ? cards[system]?.find((c) => c.slug === me.slug) : null
  const reading = !!me && !card
  // On a Vedic card whose date has another Western sign, the other-system link goes to that
  // Western sign (the one the save below names), not the rashi's Western namesake: the Vedic
  // card of the same slug carries exactly that link.
  const keepOther = system === 'vedic' && me.keep ? cards.vedic.find((c) => c.slug === me.keep.slug)?.other : null
  const other = keepOther || card?.other
  const otherSlug = keepOther ? me.keep.slug : card?.slug

  return (
    <section className={`ye-result glass${card ? ' is-on' : ''}${reading ? ' is-reading' : ''}`} id="ye-result" aria-labelledby="ye-result-h" aria-busy={reading || undefined}>
      <p className="ye-result-eyebrow"><i className="fas fa-calendar-days me-2" aria-hidden="true" />{labels.eyebrow}</p>
      {card ? (
        <div className="ye-result-body" key={`${system}-${card.slug}`}>
          <h2 className="ye-result-name" id="ye-result-h" tabIndex={-1}>{card.name}</h2>
          <p className="ye-result-headline">{card.headline}</p>
          <ul className="ye-summary">{card.summary.map((s, i) => <li key={i}>{s}</li>)}</ul>
          <dl className="ye-months">
            <div className="ye-months-best"><dt><i className="fas fa-star me-1" aria-hidden="true" />{labels.best}</dt><dd>{card.bestText}</dd></div>
            <div className="ye-months-pace"><dt><i className="fas fa-feather me-1" aria-hidden="true" />{labels.pace}</dt><dd>{card.paceText}</dd></div>
          </dl>
          <EnergyStrip energy={card.energy} months={months} labels={monthLabels} best={card.best} pace={card.pace} label={labels.energy} values={energyValues} />
          <p className="ye-hint">{labels.energyHint}</p>
          {system === 'vedic' && (
            <p className="ye-hint ye-moon-note">{fill(labels.moonNote, { sign: card.name })} <Link href="/kundli" prefetch={false}>{labels.moonLink}</Link></p>
          )}
          <div className="ye-result-actions">
            <Link href={card.href} prefetch={false} className="btn btn-gold ye-read" onClick={() => track('yearly_open', card.slug)}>
              {card.read}<span aria-hidden="true"> →</span>
            </Link>
            <Link href={other.href} prefetch={false} className="ye-other" onClick={() => track('yearly_switch', `${otherSlug}-${system === 'vedic' ? 'western' : 'vedic'}`)}>
              {other.text}
            </Link>
            {system === 'vedic' && <RevealSignButton me={me} className="btn btn-outline-cosmic btn-sm ye-keep" />}
            <button type="button" className="ye-again" onClick={clearReveal}><i className="fas fa-rotate-left me-2" aria-hidden="true" />{labels.again}</button>
          </div>
        </div>
      ) : (
        <div className="ye-result-body ye-result-empty">
          <h2 className="visually-hidden" id="ye-result-h" tabIndex={-1}>{labels.eyebrow}</h2>
          {reading ? (
            <div className="ye-skel" aria-hidden="true"><span /><span /><span /><span /><span className="ye-skel-strip" /></div>
          ) : (
            <>
              <p className="ye-pick-lead">{labels.pick}</p>
              <ul className="ye-pick list-unstyled">
                {chips.map((c) => (
                  <li key={c.slug}>
                    <Link href={c.href} prefetch={false} className="ye-pick-chip" onClick={() => track('yearly_open', c.slug)}>
                      <img src={c.img} alt="" width="22" height="22" loading="lazy" decoding="async" />{c.name}
                    </Link>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      )}
      {/* Stays mounted, so each landed card is announced (the form already said the sign). */}
      <p className="visually-hidden" role="status" aria-live="polite">{card ? fill(labels.ready, { sign: card.name }) : ''}</p>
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
        <a href="#ye-result" className="zw-today ye-see"
          onClick={() => { const h = document.getElementById('ye-result-h'); if (h) setTimeout(() => h.focus({ preventScroll: true }), 0) }}>
          {see}<span aria-hidden="true"> ↓</span>
        </a>
      </div>
    </div>
  )
}
