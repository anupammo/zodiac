// The sky explainers (/sky/<slug>): timely articles about one sky event each. No
// astronomy here: the facts below are published as they are, and tests/unit/sky.test.mjs
// recomputes every one of them with astronomy-engine (lib/sky/compute.js; print them
// with `node --import ./tests/alias.mjs tools/sky-facts.mjs`). Times are India time
// (IST, 'YYYY-MM-DDTHH:MM'); signs are indexes, 0 = Aries. Words live in content/sky.
//
// showFrom / showUntil: the days (India time) on which other pages link to the article.

export const EXPLAINERS = {
  'mercury-retrograde-february-2027': {
    kind: 'mercury',
    icon: 'fa-rotate-left',
    showFrom: '2026-12-01',
    showUntil: '2027-03-23',
    facts: {
      retro: '2027-02-09T23:05',
      direct: '2027-03-03T18:08',
      // The kit's retrograde window (first and last whole days, read at noon IST).
      window: { from: '2027-02-10', to: '2027-03-03' },
      shadowFrom: '2027-01-26',
      shadowTo: '2027-03-23',
      // Tropical (Western) zodiac, as the sign pages: Pisces 5°, back into Aquarius, direct at Aquarius 20°.
      tropical: { retroSign: 11, retroDeg: 5, directSign: 10, directDeg: 20, backInto: '2027-02-18' },
      // Sidereal (Vedic, Lahiri): Kumbha, back into Makara.
      sidereal: { retroSign: 10, directSign: 9, backInto: '2027-02-24' },
    },
  },
  'lunar-eclipse-february-2027': {
    kind: 'lunar',
    icon: 'fa-circle-half-stroke',
    showFrom: '2026-12-01',
    showUntil: '2027-02-28',
    facts: {
      type: 'penumbral',
      p1: '2027-02-21T02:42',
      peak: '2027-02-21T04:43',
      p4: '2027-02-21T06:44',
      durationMin: 242,
      // Penumbral magnitude (two decimals); the umbral one is below zero: no partial phase.
      penMag: 0.93,
      umbral: false,
      // The Moon passes south of the shadow's centre, so its northern edge is the darker one.
      darkEdge: 'north',
      moonTropical: 5, // Virgo
      moonSidereal: 4, // Simha (Leo)
      nakshatra: 9, // Magha
      masa: 10, // Magha (amanta month)
      // Greatest eclipse is above the horizon in every Indian city in lib/astro/places.js.
      visibleIndia: true,
      // The Moon is still up when the eclipse ends here…
      endSeen: ['mumbai', 'ahmedabad', 'delhi', 'jaipur'],
      // …and sets before it ends here.
      endHidden: ['kolkata', 'bhubaneswar', 'guwahati'],
      // The annular solar eclipse two weeks earlier: at night in India, so not visible here.
      solar: { kind: 'annular', date: '2027-02-06', visibleIndia: false },
    },
  },
}

export const SKY_SLUGS = Object.keys(EXPLAINERS)

/** The explainers other pages should link to on `dayKey` (India time), soonest event first. */
export function currentExplainers(dayKey) {
  return SKY_SLUGS.filter((s) => EXPLAINERS[s].showFrom <= dayKey && dayKey <= EXPLAINERS[s].showUntil)
}

/** A published IST time ('YYYY-MM-DDTHH:MM') as a Date. */
export const istDate = (s) => new Date(`${s}:00+05:30`)
