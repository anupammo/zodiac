// The EXACT key schema of content/yearly/{en,hi,bn}.js (docs/YEARLY_2027.md "Content").
// Each language file is written natively (not translated) and must hold every key below,
// with exactly the array lengths given, only the placeholders allowed for the key (and all
// the required ones), and lengths inside the bounds. tests/unit/yearly-content.test.mjs
// checks all of it, plus the banned-phrase lists at the bottom.
//
// How a spec reads:
//   text({ words: [min, max] })       a string; words are counted on spaces (en bounds;
//                                      hi and bn get LOCALE_SLACK below)
//   text({ chars: [min, max] })       a string measured in graphemes (titles, descriptions)
//   ph: ['sign', 'year']              placeholders the text MAY use, written {sign} {year}
//   req: ['date']                     placeholders the text MUST use
//   one: true                         a single sentence (no '.', '!', '?' or '।' before the end)
//   list(n, spec)                     an array of exactly n such strings
//   pairs(n, q, a)                    an array of exactly n [question, answer] pairs
//   houses(spec) / signs(spec) / bodies(list, spec) / systems(spec)
//                                     an object with exactly those keys (houses '1'..'12',
//                                     the twelve sign slugs, the listed bodies, western/vedic)
//
// Placeholders (filled by lib/yearly/compose.js; names end in _g / _l / _o for grammatical forms):
//   {sign} {sign_g} {sign_l}   the sign's name in this system: nominative, genitive, locative
//                              (names.sign.<system>.<slug>.n / .g / .l)
//   {alias}                    the same sign's name in the other system ('Mesha' on a Western
//                              English page, 'Aries' on a Vedic one; hi/bn: usually the same word)
//   {planet} {planet_g}        a body's name (names.planet.<Body>.n / .g), per system
//   {house} {house_o}          a house ordinal: plain and oblique (names.house.<n>.n / .o;
//                              en '5th'/'5th', hi 'पाँचवाँ'/'पाँचवें', bn 'পঞ্চম'/'পঞ্চম')
//   {area}                     the house's life area (names.area.<n>)
//   {date} {from} {to}         a formatted date ('9 Feb', '९ फ़र॰' is NOT used: hi keeps Latin
//                              digits, bn gets Bengali digits from Intl: '৯ ফেব')
//   {month}                    a month name (Intl, long form)
//   {year}                     the year in this language's digits (2027 / ২০২৭)
//   {kind}                     an eclipse kind word (ui.eclipseKind.*)
//   {best} {pace}              formatted month lists ('January, May and June')
//   {mercury}                  the year's Mercury retrograde windows, formatted
//   {jupiter_o} {jupiter_area} {saturn_o} {saturn_area} {rahu_o} {rahu_area} {ketu_o} {ketu_area}
//                              the house (oblique ordinal) and area where that body spends
//                              most of the year for this sign
//   {system}                   a system's display name (names.system.*)
//   {count}                    a number in this language's digits
//   {ketu} {ketu_l}            Ketu's sign (fact.skyNodes), nominative and locative
//   {n}                        a number (ui.energyValue)

export const LOCALES = ['en', 'hi', 'bn']
export const SIGN_SLUGS = ['aries', 'taurus', 'gemini', 'cancer', 'leo', 'virgo', 'libra', 'scorpio', 'sagittarius', 'capricorn', 'aquarius', 'pisces']
export const HOUSES = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12']
export const SYSTEMS = ['western', 'vedic']
export const ALL_BODIES = ['Sun', 'Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn', 'Rahu', 'Ketu']
// Bodies with month paragraphs (planet.<Body>.<house>): the Sun has month intros instead,
// and Rahu/Ketu share one axis paragraph (nodes.<Rahu's house>).
export const PARAGRAPH_BODIES = ['Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn']
export const STATION_BODIES = ['Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn']
export const ECLIPSE_KINDS = ['total', 'annular', 'partial', 'hybrid', 'penumbral']

// Hindi and Bengali word counts run a little differently (separate postpositions in Hindi,
// compounds in Bengali): their word bounds are the English ones times these factors.
export const LOCALE_SLACK = { en: [1, 1], hi: [0.8, 1.45], bn: [0.7, 1.3] }

const spec = (kind, o) => ({ kind, ph: [], req: [], ...o })
export const text = (o = {}) => spec('text', o)
export const list = (n, item) => ({ kind: 'list', n, item })
export const pairs = (n, q, a) => ({ kind: 'pairs', n, q, a })
const keyed = (keys, item) => ({ kind: 'map', keys, item })
export const houses = (item) => keyed(HOUSES, item)
export const signs = (item) => keyed(SIGN_SLUGS, item)
export const bodies = (names, item) => keyed(names, item)
export const systems = (item) => keyed(SYSTEMS, item)
export const obj = (fields) => ({ kind: 'obj', fields })

const SIGN_PH = ['sign', 'sign_g', 'sign_l', 'alias']
const YEAR_VARS = ['best', 'pace', 'mercury', 'jupiter_o', 'jupiter_area', 'saturn_o', 'saturn_area', 'count']
const label = (max = 40) => text({ chars: [1, max] })
const form = obj({ n: label(24), g: label(26), l: label(28) })

export const SCHEMA = obj({
  // ── Search snippets ─────────────────────────────────────────────────────────
  meta: obj({
    // <title> of the hub (site name is appended by the layout: keep the phrase first).
    // en western "Horoscope 2027: Yearly Predictions for All 12 Signs"
    // hi vedic "राशिफल 2027: सभी 12 राशियों का वार्षिक भविष्यफल"
    hubTitle: systems(text({ chars: [20, 62], req: ['year'], ph: ['year'] })),
    hubDescription: systems(text({ chars: [100, 160], req: ['year'], ph: ['year'] })),
    // <title> of a sign page. en western "{sign} Horoscope {year}: Yearly & Monthly Predictions",
    // en vedic "{sign} Rashifal {year}: Vedic {alias} Yearly Horoscope", hi vedic "{sign} राशिफल {year}: ...",
    // bn vedic "{sign} রাশিফল {year}: ..." (the words people type, first).
    signTitle: systems(text({ chars: [20, 62], req: ['sign', 'year'], ph: [...SIGN_PH, 'year'] })),
    // Share-card text (OG/Twitter title when different from the page title is not used: this is the share sheet text).
    shareText: systems(text({ chars: [20, 120], req: ['sign', 'year'], ph: [...SIGN_PH, 'year'] })),
  }),

  // ── Words the templates fill in ────────────────────────────────────────────
  names: obj({
    // Body names per system (hi Western 'बृहस्पति', Vedic 'गुरु' or 'बृहस्पति'; bn 'বৃহস্পতি'), with the genitive.
    planet: systems(bodies(ALL_BODIES, obj({ n: label(20), g: label(22) }))),
    // Sign names per system: nominative, genitive, locative ('in Aries' / 'मेष में' / 'মেষে').
    // en Western 'Aries', en Vedic 'Mesha'; hi and bn use the rashi names in both systems.
    sign: systems(signs(form)),
    // House ordinals: plain and oblique ('5th'; hi 'पाँचवाँ' / 'पाँचवें'; bn 'পঞ্চম').
    house: houses(obj({ n: label(14), o: label(14) })),
    // A house's life areas, short, as they read after "your 5th house of …" (2-6 words).
    area: houses(text({ words: [1, 6] })),
    system: systems(label(30)),
  }),

  // ── Per sign, per system: the authored year (READ tools/yearly-facts.mjs first) ─────
  // Never name months or dates here (the page prints best/pace months and dates from the
  // computed facts); planets and houses may be named and must match the facts.
  signs: signs(systems(obj({
    // The year in one line, shown big on the hub card and under the page title.
    headline: text({ words: [6, 14], chars: [20, 90] }),
    // Three lines under it: what the year is about, the main opportunity, the main lesson.
    summary: list(3, text({ words: [12, 28] })),
    // Key themes, non-advisory: tendencies, reflection, small practical habits.
    love: text({ words: [40, 75] }),
    work: text({ words: [40, 75] }),
    wellbeing: text({ words: [40, 75] }),
    // <meta name="description"> of the sign page.
    meta: text({ chars: [110, 160] }),
  }))),

  // ── Hub page (one per system) ──────────────────────────────────────────────
  hub: systems(obj({
    // SEO intro under the calculator: what this is, how it is computed, how to read it.
    intro: list(2, text({ words: [45, 95], ph: ['year'] })),
    // The year's big sky for everyone (sign-independent, from the "sky" part of the tools output):
    // [0] Jupiter, [1] Saturn, [2] Western: eclipses and Mercury retrogrades / Vedic: Rahu-Ketu and eclipses.
    sky: list(3, text({ words: [40, 80], ph: ['year'] })),
    faq: pairs(5, text({ words: [4, 18], ph: ['year'] }), text({ words: [25, 80], ph: ['year'] })),
  })),

  // ── Month sections ─────────────────────────────────────────────────────────
  month: obj({
    // Keyed by the Sun's house that month (every month of a sign-year has a different one).
    title: houses(list(2, text({ words: [2, 7], chars: [6, 48] }))),
    intro: houses(list(3, text({ words: [28, 55], ph: SIGN_PH }))),
    // One short bullet each: "Lean into" (the Sun's house) and "Go gently with" (the month's
    // hardest house). Activities and attitudes, never advice on money, health or law.
    // Three variants each: the twelve sign pages rotate through them (4 pages per variant).
    lean: houses(list(3, text({ words: [4, 14] }))),
    gentle: houses(list(3, text({ words: [4, 14] }))),
  }),

  // A body in a house (whole-sign, from the sign): the month paragraphs. 2 variants each.
// {planet} / {planet_g} are the body's name in this system (hi: बृहस्पति on Western, गुरु on Vedic).
  planet: bodies(PARAGRAPH_BODIES, houses(list(2, text({ words: [28, 58], ph: [...SIGN_PH, 'planet', 'planet_g'] })))),
  // A body moving backward: the month Mars, Jupiter or Saturn moves back into a sign while
  // retrograde, and Mars in a month it is retrograde at mid-month. A return and review, never
  // a fresh burst. House-neutral: name {house_o} or {area} in most sentences, so the twelve
  // sign pages that use one text in the same month share as few whole sentences as possible.
  back: obj({
    Mars: list(3, text({ words: [28, 58], req: ['house_o'], ph: [...SIGN_PH, 'planet', 'planet_g', 'house', 'house_o', 'area'] })),
    Jupiter: list(2, text({ words: [28, 58], req: ['house_o'], ph: [...SIGN_PH, 'planet', 'planet_g', 'house', 'house_o', 'area'] })),
    Saturn: list(2, text({ words: [28, 58], req: ['house_o'], ph: [...SIGN_PH, 'planet', 'planet_g', 'house', 'house_o', 'area'] })),
  }),
  // Rahu in house N with Ketu opposite (N+6): Vedic pages only.
  nodes: houses(list(2, text({ words: [30, 62], ph: SIGN_PH }))),
  // Stations: the body turns retrograde / direct in a house. ONE short sentence, the bare fact
  // frame (body, date, {house_o}, {area} optional) with no house-neutral meaning clause: the
  // dates are the same on all 12 pages of a system, so such a clause would repeat on each.
  // The event line goes on with a stationHouse sentence (below), which carries the meaning.
  station: bodies(STATION_BODIES, obj({
    retro: list(2, text({ words: [8, 18], req: ['date', 'house_o'], ph: ['date', 'house', 'house_o', 'area', 'planet', 'planet_g', ...SIGN_PH], one: true })),
    direct: list(2, text({ words: [8, 18], req: ['date', 'house_o'], ph: ['date', 'house', 'house_o', 'area', 'planet', 'planet_g', ...SIGN_PH], one: true })),
  })),
  // A body's third station of a type in a year (Mercury retrograde three times): one text per
  // type, a bare frame with the date and the house, like station.
  stationMore: obj({
    retro: text({ words: [8, 18], req: ['date', 'planet', 'house_o'], ph: ['date', 'house', 'house_o', 'area', 'planet', 'planet_g', ...SIGN_PH], one: true }),
    direct: text({ words: [8, 18], req: ['date', 'planet', 'house_o'], ph: ['date', 'house', 'house_o', 'area', 'planet', 'planet_g', ...SIGN_PH], one: true }),
  }),
  // What a station means in house h: the sentence after the station (or stationMore) line.
  // Any body (Mercury's three retrogrades are most of them, so talks, messages and plans of
  // the house read well), no placeholders. STATION_HOUSE_N variants, used by the year's
  // stations of a type in turn: a sentence is on at most 2 of a system's 12 pages.
  stationHouse: houses(obj({
    retro: list(3, text({ words: [8, 24], one: true })),
    direct: list(3, text({ words: [8, 24], one: true })),
  })),
  // Eclipses by the house they fall in.
  // {kind} is an adjective such as 'annular' or 'total': in English it follows 'The' or a date,
  // never 'a' ('a annular'). hi/bn: ui.eclipseKind already reads as a prefix word.
  eclipse: obj({
    solar: houses(text({ words: [16, 38], req: ['date'], ph: ['date', 'kind', ...SIGN_PH] })),
    lunar: houses(text({ words: [16, 38], req: ['date'], ph: ['date', 'kind', ...SIGN_PH] })),
  }),

  // A second eclipse of the same type in one house in a year (Vedic 2027: two lunar eclipses in Makara).
  eclipseMore: obj({
    solar: text({ words: [16, 38], req: ['date', 'house_o'], ph: ['date', 'kind', 'house', 'house_o', 'area', ...SIGN_PH] }),
    lunar: text({ words: [16, 38], req: ['date', 'house_o'], ph: ['date', 'kind', 'house', 'house_o', 'area', ...SIGN_PH] }),
  }),

  // ── FAQs of a sign page (FAQPage JSON-LD: the answers must read well on their own) ─────
  // [0] How will {year} be for {sign}?  [1] best months  [2] months to pace yourself
  // [3] Mercury retrograde dates  [4] western: "Western or Vedic?" / vedic: "Moon sign or Sun sign?"
  faq: systems(pairs(5,
    text({ words: [4, 18], req: ['sign'], ph: [...SIGN_PH, 'year'] }),
    text({ words: [25, 85], ph: [...SIGN_PH, 'year', ...YEAR_VARS, 'rahu_o', 'rahu_area', 'ketu_o', 'ketu_area', 'system'] }))),

  // ── Fact lines ("In the sky" under each month, the key dates list, the hub's sky list) ───
  fact: obj({
    // inHouse / sunShift: {sign} / {sign_l} are the sign OF THAT HOUSE (where the body is), not the page's sign.
    inHouse: text({ words: [3, 16], req: ['planet', 'house_o'], ph: ['planet', 'planet_g', 'house', 'house_o', 'area', 'sign', 'sign_l'] }),
    ingress: text({ words: [4, 20], req: ['planet', 'date', 'house_o'], ph: ['planet', 'planet_g', 'date', 'sign', 'sign_g', 'sign_l', 'house', 'house_o', 'area'] }),
    ingressBack: text({ words: [4, 22], req: ['planet', 'date', 'house_o'], ph: ['planet', 'planet_g', 'date', 'sign', 'sign_g', 'sign_l', 'house', 'house_o', 'area'] }),
    nodesIngress: text({ words: [4, 24], req: ['date', 'house_o'], ph: ['date', 'sign', 'sign_l', 'house', 'house_o', 'area'] }),
    retro: text({ words: [4, 18], req: ['planet', 'date'], ph: ['planet', 'planet_g', 'date', 'sign', 'sign_l', 'house', 'house_o', 'area'] }),
    direct: text({ words: [4, 18], req: ['planet', 'date'], ph: ['planet', 'planet_g', 'date', 'sign', 'sign_l', 'house', 'house_o', 'area'] }),
    retroWindow: text({ words: [2, 14], req: ['planet', 'from', 'to'], ph: ['planet', 'planet_g', 'from', 'to', 'sign', 'sign_l'] }),
    eclipseSolar: text({ words: [4, 18], req: ['date', 'kind'], ph: ['date', 'kind', 'sign', 'sign_l', 'house', 'house_o', 'area'] }),
    eclipseLunar: text({ words: [4, 18], req: ['date', 'kind'], ph: ['date', 'kind', 'sign', 'sign_l', 'house', 'house_o', 'area'] }),
    sunShift: text({ words: [4, 18], req: ['date', 'house_o'], ph: ['date', 'sign', 'sign_l', 'house', 'house_o', 'area'] }),
    // Hub list (no houses): "{date}: Jupiter enters Virgo".
    skyIngress: text({ words: [3, 14], req: ['planet', 'date', 'sign'], ph: ['planet', 'planet_g', 'date', 'sign', 'sign_l'] }),
    // A backward (retrograde) move into a sign, e.g. Vedic Jupiter back into Karka on 25 Jan.
    skyIngressBack: text({ words: [3, 14], req: ['planet', 'date', 'sign'], ph: ['planet', 'planet_g', 'date', 'sign', 'sign_l'] }),
    // Vedic hub, first row, in a year the nodes do not change sign: {sign} Rahu's sign, {ketu} Ketu's.
    skyNodes: text({ words: [3, 14], ph: ['sign', 'sign_l', 'ketu', 'ketu_l'] }),
    skyStation: obj({ retro: text({ words: [3, 14], req: ['planet', 'date'], ph: ['planet', 'planet_g', 'date', 'sign', 'sign_l'] }), direct: text({ words: [3, 14], req: ['planet', 'date'], ph: ['planet', 'planet_g', 'date', 'sign', 'sign_l'] }) }),
    skyEclipse: obj({ solar: text({ words: [3, 14], req: ['date', 'kind'], ph: ['date', 'kind', 'sign', 'sign_l'] }), lunar: text({ words: [3, 14], req: ['date', 'kind'], ph: ['date', 'kind', 'sign', 'sign_l'] }) }),
  }),

  // ── Interface ──────────────────────────────────────────────────────────────
  ui: obj({
    // Breadcrumb / link names.
    crumbHub: systems(text({ chars: [4, 40], req: ['year'], ph: ['year'] })),
    // Also the hub grid card titles, the hub ItemList names, the wheel's centre link and prev/next links.
    crumbSign: systems(text({ chars: [4, 40], req: ['sign', 'year'], ph: [...SIGN_PH, 'year'] })),
    // Hub hero.
    hubEyebrow: systems(label(40)),
    hubH1: systems(text({ chars: [10, 70], req: ['year'], ph: ['year'] })),
    hubLead: systems(text({ words: [10, 35], ph: ['year'] })),
    resultEyebrow: text({ chars: [4, 40], ph: ['year', ...SIGN_PH] }),
    readFull: text({ chars: [8, 60], req: ['sign'], ph: [...SIGN_PH, 'year'] }),
    // The hub's link to the other system's hub: no sign is known there.
    otherSystem: text({ chars: [8, 80], req: ['system'], ph: ['system', 'year'] }),
    gridTitle: systems(text({ chars: [4, 60], ph: ['year'] })),
    gridLead: text({ words: [6, 30], ph: ['year'] }),
    skyTitle: text({ chars: [4, 60], ph: ['year'] }),
    // Summary card and sign page summary.
    best: label(30),
    pace: label(30),
    energy: label(30),
    energyHint: text({ words: [8, 30] }),
    tone: obj({ ease: label(16), steady: label(16), focus: label(16) }),
    toneHint: obj({ ease: text({ words: [3, 14] }), steady: text({ words: [3, 14] }), focus: text({ words: [3, 14] }) }),
    // Sign page.
    signEyebrow: systems(text({ chars: [4, 48], ph: ['year'] })),
    signH1: systems(text({ chars: [8, 70], req: ['sign', 'year'], ph: [...SIGN_PH, 'year'] })),
    glance: text({ chars: [4, 48], ph: ['year', ...SIGN_PH] }),
    themes: text({ chars: [4, 48], ph: ['year', ...SIGN_PH] }),
    themeLove: label(32),
    themeWork: label(32),
    themeWellbeing: label(32),
    yearSky: text({ chars: [4, 60], ph: ['year', ...SIGN_PH] }),
    months: text({ chars: [4, 48], ph: ['year', ...SIGN_PH] }),
    monthHeading: text({ chars: [4, 80], req: ['month', 'title'], ph: ['month', 'title', 'year'] }),
    inTheSky: label(32),
    leanInto: label(32),
    goGently: label(32),
    jump: label(32),
    keyDates: text({ chars: [4, 48], ph: ['year', ...SIGN_PH] }),
    keyDatesLead: text({ words: [6, 30], ph: ['year', ...SIGN_PH] }),
    skyLink: label(32),
    faq: label(48),
    // switchTo[other]: the link to the OTHER system's page of this sign. Inside it {sign}/{sign_g}/{sign_l}
    // are the other system's name (the page the link goes to) and {alias} is this page's own name.
    switchTo: systems(text({ chars: [8, 90], req: ['sign'], ph: [...SIGN_PH, 'year'] })),
    // Vedic pages: rashifal is read from the Moon sign; the date-of-birth sign is the sidereal Sun sign.
    moonSignNote: text({ words: [20, 60], ph: ['sign'] }), // the hub card fills only {sign}
    moonSignLink: label(48),
    // The Vedic hub wheel's legend: its Sun and Moon are sidereal (Lahiri) there.
    wheelSidereal: label(40),
    // Hub: said to screen readers when the result card lands; and the empty slot's sign chips.
    resultReady: text({ chars: [8, 90], req: ['sign'], ph: ['sign', 'year'] }),
    pickSign: label(48),
    // Energy strip, read aloud after the month: '3 of 5'.
    energyValue: text({ chars: [2, 24], req: ['n'], ph: ['n'] }),
    method: systems(text({ words: [25, 80], ph: ['year'] })),
    disclaimer: text({ words: [15, 50] }),
    // Keep it in the app.
    ctaTitle: text({ chars: [4, 60], ph: [...SIGN_PH, 'year'] }),
    ctaLead: text({ words: [10, 40], ph: [...SIGN_PH, 'year'] }),
    // Vedic pages: saved signs and morning notes follow the Western sun sign, so those
    // pages say so and link to the Western calculator instead of offering Save/Remind.
    ctaLeadVedic: text({ words: [10, 40], ph: [...SIGN_PH, 'year'] }),
    ctaVedicNote: text({ words: [10, 40], ph: [...SIGN_PH, 'year'] }),
    ctaVedicLink: text({ chars: [8, 60], ph: ['year'] }),
    ctaSave: text({ chars: [4, 48], ph: SIGN_PH }),
    ctaSaved: text({ chars: [4, 48], ph: SIGN_PH }),
    ctaInstall: label(48),
    ctaInstallHint: text({ words: [5, 28] }),
    ctaSignIn: label(48),
    ctaSignInHint: text({ words: [5, 28] }),
    ctaRemind: text({ chars: [4, 60], ph: SIGN_PH }),
    ctaRemindHint: text({ words: [5, 30], ph: SIGN_PH }),
    eclipseKind: bodies(ECLIPSE_KINDS, label(20)),
    // The word before the last item of a list: "January, May and June" (en 'and', hi 'और', bn 'ও').
    listAnd: label(12),
    updated: text({ chars: [4, 80], ph: ['year'] }),
    draft: text({ words: [4, 30] }),
  }),
})

// Tone guard (docs/YEARLY_2027.md "Tone"): phrases that must never appear, case-insensitive,
// matched at the START of a word (so 'cure' catches 'cured' but not 'secure', and Hindi
// 'पति' catches 'पति' but not 'बृहस्पति'). Writers may add to their own language's list;
// never remove. The list is a net for slips, not the tone rules themselves.
export const BANNED = {
  en: [
    'guarantee', 'definitely will', 'will definitely', 'for sure', 'destined', 'doomed', 'disaster', 'curse',
    'luck', 'unlucky', 'fortunate', 'invest now', 'buy stocks', 'buy gold', 'lottery', 'jackpot',
    'diagnos', 'cure', 'disease', 'surgery', 'medication', 'lawsuit', 'sue ', 'divorce',
    'husband', 'wife', 'boyfriend', 'girlfriend', 'your boss', 'your job', 'church', 'temple', 'god ',
    'must not', 'beware', 'danger',
  ],
  hi: [
    'गारंटी', 'निश्चित रूप से', 'पक्का होगा', 'अशुभ', 'दुर्भाग्य', 'सौभाग्य', 'भाग्यशाली', 'शाप', 'विनाश', 'संकट',
    'निवेश करें', 'शेयर खरीदें', 'सोना खरीदें', 'लॉटरी', 'बीमारी', 'रोग', 'इलाज', 'ऑपरेशन', 'दवा', 'मुकदमा', 'तलाक',
    'पति', 'पत्नी', 'प्रेमिका', 'प्रेमी', 'आपकी नौकरी', 'बॉस', 'मंदिर', 'भगवान', 'खतरा', 'सावधान रहें',
  ],
  bn: [
    'গ্যারান্টি', 'নিশ্চিতভাবে', 'অবশ্যই হবে', 'অশুভ', 'দুর্ভাগ্য', 'সৌভাগ্য', 'ভাগ্যবান', 'অভিশাপ', 'বিপর্যয়', 'সংকট',
    'বিনিয়োগ করুন', 'শেয়ার কিনুন', 'সোনা কিনুন', 'লটারি', 'রোগ', 'অসুখ', 'চিকিৎসা', 'অস্ত্রোপচার', 'ওষুধ', 'মামলা', 'বিবাহবিচ্ছেদ',
    'স্বামী', 'স্ত্রী', 'প্রেমিকা', 'প্রেমিক', 'আপনার চাকরি', 'মন্দির', 'ভগবান', 'বিপদ', 'সাবধান থাকুন',
  ],
}
// Keys whose text is exempt from BANNED (names and labels, e.g. a planet is not a "temple").
export const BANNED_EXEMPT = ['names.']
