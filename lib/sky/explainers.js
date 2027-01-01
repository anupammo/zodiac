// The sky explainers (/sky/<slug>): timely articles about one sky event each. No
// astronomy here: the facts below are published as they are, and tests/unit/sky.test.mjs
// recomputes every one of them with astronomy-engine (lib/sky/compute.js; print them
// with `node --import ./tests/alias.mjs tools/sky-facts.mjs`). Times are India time
// (IST, 'YYYY-MM-DDTHH:MM'); signs are indexes, 0 = Aries. Words live in content/sky.
//
// showFrom / showUntil: the days (India time) on which other pages link to the article.
// published / modified: the article's own dates (JSON-LD, the page header and the sitemap);
// bump `modified` when its text materially changes.

export const EXPLAINERS = {
  'makar-sankranti-january-2027': {
    kind: 'sankranti',
    icon: 'fa-sun',
    showFrom: '2027-01-01',
    showUntil: '2027-01-20',
    published: '2027-01-01',
    modified: '2027-01-01',
    facts: {
      // The Sun enters sidereal (Lahiri) Makara. Published from the Swiss Ephemeris Lahiri
      // ayanamsa (true ayanamsa, with nutation), which the printed panchangs follow: 21:10:25 IST;
      // Drik Panchang gives 21:14 and other panchangs 21:06-21:14, so the page says "about".
      // lib/astro's makarSankranti() uses the same true Lahiri ayanamsa and lands a few seconds
      // later (21:10:31); the test holds it to a minute of both. Rounded to the minute, as the
      // other explainers, and kept as published.
      ingress: '2027-01-14T21:10',
      // After 18:00 IST, so it is kept the next day, as lib/astro festivalsOn (and the push) have it.
      festival: '2027-01-15',
      // Tropical (Western) zodiac at that moment: Capricorn 24°. The Sun entered tropical
      // Capricorn at the December solstice, when it turned north.
      tropical: { sign: 9, deg: 24 },
      solstice: '2026-12-22',
      // The year before and the year after, for "14 or 15 January": moment and day kept.
      // Swiss Ephemeris Lahiri, as `ingress` (15:07:19 and 03:24:01; lib/astro within seconds).
      prev: { ingress: '2026-01-14T15:07', festival: '2026-01-14' },
      next: { ingress: '2028-01-15T03:24', festival: '2028-01-15' },
    },
  },
  'mercury-retrograde-february-2027': {
    kind: 'mercury',
    icon: 'fa-rotate-left',
    showFrom: '2026-12-01',
    showUntil: '2027-03-23',
    published: '2026-12-31',
    modified: '2026-12-31',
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
    published: '2026-12-31',
    modified: '2026-12-31',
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
