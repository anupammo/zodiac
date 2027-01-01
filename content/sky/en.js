// Sky explainers (app/[locale]/sky/[slug]): English is the master; hi.js and bn.js hold
// the same structure (tests/unit/sky.test.mjs checks it). Server only: none of this
// reaches the browser bundle. {name} placeholders are filled from lib/sky/explainers.js
// (dates, times and signs, formatted in the page's language), never typed in by hand.
// Voice: warm and practical, as the sign kit's do's and don'ts; tradition is offered,
// never imposed, and nothing here should make anyone afraid.

export default {
  vars: [
    'retroDate', 'retroTime', 'directDate', 'directTime', 'windowFrom', 'windowTo', 'shadowFrom', 'shadowTo',
    'retroSign', 'directSign', 'retroDeg', 'directDeg', 'backInto', 'sRetroSign', 'sDirectSign', 'sBackInto', 'mercuryMantra',
    'peakDate', 'p1Time', 'peakTime', 'p4Time', 'hours', 'minutes', 'mag', 'moonSign', 'sMoonSign', 'nakshatra', 'solarDate',
    'ingressDate', 'ingressTime', 'festivalDate', 'tropSign', 'tropDeg', 'solsticeDate',
    'prevIngressDate', 'prevIngressTime', 'prevFestivalDate', 'nextIngressDate', 'nextIngressTime', 'nextFestivalDate',
  ],
  ui: {
    section: 'In the sky',
    soon: 'Coming up in the sky',
    glance: 'At a glance',
    forSigns: 'What it means for your sign',
    house: '{ord} house ({area})',
    faq: 'Common questions',
    related: 'Keep exploring',
    eclipses: 'Every eclipse, with times for your city',
    horoscope: 'Today’s horoscope for your sign',
    panchang: 'Today’s Panchang',
    method: 'Times are India Standard Time (IST), computed from the planets’ positions (astronomy-engine). Signs are counted from your sun sign with whole-sign houses in the tropical zodiac, as on the sign pages. Traditional guidance, for reflection.',
  },
  articles: {
    'makar-sankranti-january-2027': {
      title: 'Makar Sankranti, January 2027',
      metaTitle: 'Makar Sankranti 2027: date, IST time and what it means',
      description: 'Makar Sankranti 2027 is on {festivalDate}: the Sun enters Makara at about {ingressTime} IST on {ingressDate}. Why the date moves, Pongal, Lohri, Uttarayan, Magh Bihu and Poush Sankranti, and what it means for each sign.',
      short: '{festivalDate}: the Sun moves into Makara, a harvest festival across India',
      lead: 'The Sun moves into Makara (Capricorn in the Vedic zodiac) at about {ingressTime} IST on {ingressDate}; panchangs give a few minutes either side. That is after sunset, so the festival is usually kept the next day, {festivalDate}. A harvest festival of til and jaggery, kites and bonfires, celebrated under many names across India.',
      glance: [
        ['The Sun enters Makara', '{ingressDate}, about {ingressTime} IST (Vedic zodiac, Lahiri ayanamsa; panchangs differ by a few minutes)'],
        ['Festival day', '{festivalDate} (the moment falls after sunset)'],
        ['Western zodiac', 'The Sun is at {tropDeg}° {tropSign}; it entered {tropSign} at the solstice on {solsticeDate}'],
        ['Also known as', 'Pongal, Lohri (the evening before), Uttarayan, Magh Bihu, Poush Sankranti, Khichdi'],
        ['Festive food', 'Til (sesame) and gur (jaggery), khichdi, pongal, pithe'],
      ],
      sections: [
        {
          h: 'What is Makar Sankranti?',
          p: [
            'A Sankranti is the moment the Sun moves from one sign into the next, twelve times a year. Makar Sankranti, when it enters Makara, is the one celebrated most widely. It is one of the few Hindu festivals set by the Sun rather than the Moon, which is why it stays in mid-January while Holi and Diwali move by weeks from year to year.',
            'In tradition it marks the start of Uttarayan, the Sun’s northward journey, a season long welcomed as auspicious: the days are growing longer, the new harvest is coming in, and families gather. This year the Sun crosses into Makara at about {ingressTime} IST on {ingressDate}.',
          ],
        },
        {
          h: 'Why 14 or 15 January?',
          p: [
            'The date follows the exact moment the Sun enters Makara, and that moment comes about six hours later each year, then steps back after a leap year. Panchangs usually keep the festival on the day of the entry if it happens in daylight, and on the next day if it happens after sunset.',
            'In 2026 the Sun entered Makara at about {prevIngressTime} on {prevIngressDate}, and the festival was on {prevFestivalDate}. In 2027 it enters at {ingressTime} on {ingressDate}, after sunset, so the festival moves to {festivalDate}. In 2028 the moment falls at {nextIngressTime} on {nextIngressDate}, so the festival is that day. Regional calendars have their own rules, so your panchang or your family may keep a different day; each is right by its own reckoning.',
          ],
        },
        {
          h: 'One festival, many names',
          p: [
            'In Tamil Nadu it is Pongal, named after the dish of new rice boiled with milk and jaggery until it overflows, with thanks to the Sun and to the cattle over the days that follow. In Punjab and around Delhi, Lohri is lit on the evening before: bonfires, songs, and handfuls of til, peanuts, popcorn and rewri tossed into the fire. In Gujarat and Rajasthan it is Uttarayan, and the sky fills with kites from dawn. In Assam it is Magh Bihu (Bhogali Bihu), with community feasts and the meji fire, and in Uttar Pradesh and Bihar it is often simply called Khichdi, after the dish that is cooked and given away.',
            'In Bengal it is Poush Sankranti, the last day of the month of Poush (Bengali panjikas fix that day by their own rule, so it can fall a day apart from the date above), and the home festival is Poush Parbon: pithe and puli made with new rice, coconut and nolen gur (the winter date-palm jaggery), patishapta and payesh. Many families begin the cooking the day before, and pilgrims gather at Gangasagar, where the Ganga meets the sea, for a holy dip.',
            'Across much of India til and gur are shared as laddoos, chikki or gajak. In Maharashtra people hand them out with the words “tilgul ghya, god god bola”: take this sweet, and speak sweetly. Filling winter food, and a gentle way to begin the new season on good terms.',
          ],
        },
      ],
      do: [
        'Share til-gur or a home-made sweet with neighbours and colleagues',
        'Call or visit your elders; many families seek their blessings on this day',
        'Give food, warm clothes or a blanket to someone who needs them',
        'Fly kites with care: cotton thread, open spaces, and an eye on birds and power lines',
        'Check your own panchang or family custom for the day and the timing of rituals',
      ],
      dont: [
        'Using glass-coated or nylon (“Chinese”) manja: it injures birds and people, and is banned in many places',
        'Flying kites from a roof without a parapet, or leaving children up there alone',
        'Leaving a bonfire unattended, or lighting one close to homes and wires',
        'Worrying over 14 or 15: families keep the day by their own tradition, and both are kept in good faith',
      ],
      signsIntro: 'Counted from your sun sign, the Sun is in this house of your chart at Sankranti ({tropSign} in the Western zodiac). One warm, practical focus for the new season:',
      houses: {
        1: 'Set one clear personal goal for the months ahead, and take the first small step.',
        2: 'Cook or share a festive meal at home; look over the household budget for the new season.',
        3: 'Send a sweet and a call to a brother, sister or neighbour; a short trip may lift your mood.',
        4: 'Spend the day at home with family, and give some time to your mother or an elder of the house.',
        5: 'Fly a kite, cook or make something with children; let play and creativity lead the day.',
        6: 'Set up a steady winter routine: regular meals, good sleep and a little movement every day.',
        7: 'Celebrate with your partner or a close friend; a kind word can ease what has gone unsaid.',
        8: 'Quietly sort out shared money or pending paperwork, and let an old worry go with the old season.',
        9: 'Seek the blessings of elders or a teacher; a visit to a temple, a river or a place you love may bring calm.',
        10: 'Plan the year’s work goals with a steady head; steady effort is what people notice.',
        11: 'Meet friends, share sweets, and reconnect with a group or community you value.',
        12: 'Give in charity, rest, and spend a quiet hour in reflection or prayer.',
      },
      trad: {
        h: 'In tradition',
        p: [
          'Many families bathe early on the day, and those who can take a holy dip in the Ganga, at Prayagraj or at Gangasagar. Water is offered to the Sun (Surya arghya), often at sunrise, and til, jaggery, rice, khichdi or blankets are given in charity (daan). The punya kaal, the window for these rituals, is reckoned from the exact moment of the Sankranti; your panchang gives the timing for your city. All of these are offerings of the heart, never requirements.',
        ],
      },
      faq: [
        ['Is Makar Sankranti on 14 or 15 January in 2027?', 'The Sun enters Makara at about {ingressTime} IST on {ingressDate}, after sunset, so the festival is generally kept on {festivalDate}. Some regional calendars and families keep {ingressDate}; follow your own panchang or custom.'],
        ['Why does the date change from year to year?', 'It follows the exact moment the Sun enters Makara, which comes about six hours later each year and steps back after a leap year. When the moment falls after sunset, the festival moves to the next day.'],
        ['Does the Sun really start moving north at Makar Sankranti?', 'In astronomy the Sun turns north at the December solstice, which was on {solsticeDate} 2026, the day the Sun entered {tropSign} in the Western zodiac. The Earth’s axis slowly wobbles, so over the centuries the two dates have drifted apart (the ayanamsa, about {tropDeg}° today). Tradition still celebrates Uttarayan with Makar Sankranti, and both mark the same season of lengthening days.'],
        ['Why is it called Poush Sankranti in Bengal?', 'The Bengali calendar is a solar one: each month ends at a Sankranti. Makar Sankranti closes the month of Poush, so it is Poush Sankranti, and the month of Magh follows. Bengali panjikas use their own reckoning, so their moment can differ a little from the one here, and the day by one; check your panjika.'],
      ],
    },
    'mercury-retrograde-february-2027': {
      title: 'Mercury retrograde, February 2027',
      metaTitle: 'Mercury retrograde February 2027: dates, IST times and what it means',
      description: 'Mercury is retrograde from {retroDate} to {directDate} 2027. Exact IST times, what it means for each sign, and simple do’s and don’ts.',
      short: '{retroDate} – {directDate}: slow down, double-check, finish old work',
      lead: 'Mercury turns retrograde late on {retroDate} and turns direct on {directDate}. Three weeks to slow down, read twice and finish what is already on your plate: a season for care, not for worry.',
      glance: [
        ['Turns retrograde', '{retroDate}, {retroTime} IST'],
        ['Turns direct', '{directDate}, {directTime} IST'],
        ['Western zodiac', 'Turns at {retroDeg}° {retroSign}, slips back into {directSign} on {backInto}, turns direct at {directDeg}° {directSign}'],
        ['Vedic zodiac', 'Turns in {sRetroSign}, slips back into {sDirectSign} on {sBackInto}'],
        ['Settling-in weeks', '{shadowFrom} – {shadowTo}'],
      ],
      sections: [
        {
          h: 'What is Mercury retrograde?',
          p: [
            'Three or four times a year Mercury seems to stop, drift backwards against the stars for about three weeks, and then move on again. Nothing really reverses: the Earth is overtaking a quicker planet on the inside track, and from here it looks as if Mercury slips back. The two turning points are called stations. In Indian astrology a planet in this phase is called vakri.',
            'This time Mercury stations retrograde at {retroTime} IST on {retroDate}, so the first whole day of the retrograde is {windowFrom}, the date the sign pages use. It stations direct at {directTime} IST on {directDate}.',
          ],
        },
        {
          h: 'What it means',
          p: [
            'Mercury (Budh) looks after speech, writing, trade, short journeys and the small machinery of daily life: messages, bills, phones and paperwork. Tradition reads its retrograde as a time when these need a second look. It is a good season for anything that begins with “re”: review, revise, repair, reconnect.',
            'It is not a time of bad luck. Weddings, exams, interviews and journeys go ahead as usual; plans made with care still go well. Expect small delays, crossed messages and old matters coming back for a second round, and give yourself a little extra time.',
          ],
        },
        {
          h: 'This time: {retroSign} and {directSign}',
          p: [
            'In the Western zodiac Mercury turns in {retroSign}, the sign of imagination, rest and letting go, and slips back into {directSign}, the sign of friends, groups and future plans, on {backInto}. Old ideas, half-finished creative work and friends from the past may come back to you.',
            'In the Vedic (sidereal) zodiac used in Indian almanacs, the same loop turns in {sRetroSign} and slips back into {sDirectSign} on {sBackInto}.',
            'Many astrologers also watch the “shadow”: from {shadowFrom} Mercury travels the stretch it will later retrace, and by {shadowTo} it has moved past it. Treat these as easing-in and settling weeks, not as part of the retrograde itself.',
          ],
        },
      ],
      do: [
        'Back up your phone and photos before {retroDate}',
        'Read every message, form and booking twice before you send or pay',
        'Finish, edit and repair: old drafts, pending repairs, an unfinished course',
        'Reconnect with someone you have lost touch with',
        'Leave extra time for travel, deliveries and appointments',
      ],
      dont: [
        'Signing big contracts in a hurry: if it can’t wait, read slowly and keep copies',
        'Buying phones, laptops or vehicles on impulse',
        'Replying in anger to a confusing message: ask before you assume',
        'Reading every small hiccup as a sign: most delays are just delays',
      ],
      signsIntro: 'Counted from your sun sign, Mercury turns retrograde in this house of your chart. One small, practical focus for the three weeks:',
      houses: {
        1: 'Rethink how you present yourself, and polish a personal goal before you relaunch it.',
        2: 'Recheck budgets, bills and bank details; mend a small misunderstanding at home with patience.',
        3: 'Read messages twice and leave extra time for short trips; a sibling or neighbour may need a second talk.',
        4: 'Finish pending home repairs and family paperwork; don’t rush a move or a property deal.',
        5: 'Return to an old hobby or creative project, and give children and loved ones a patient ear.',
        6: 'Clear the work backlog and tidy your routine; keep the health check-ups you have booked.',
        7: 'Revisit agreements with a partner calmly; clarify before you commit.',
        8: 'Review insurance, taxes and shared money, and finish research you set aside.',
        9: 'Recheck travel plans and applications; an old teacher’s advice may help again.',
        10: 'Double-check the work you show seniors; review your career plan rather than overhaul it.',
        11: 'Old friends and contacts come back; follow up on money owed before starting new ventures.',
        12: 'Rest, sleep well and reflect; tidy up old expenses and quiet loose ends.',
      },
      trad: {
        h: 'In tradition',
        p: [
          'Panchangs note vakri Budh, but tradition asks for no fast and no Sutak for it. Some people like to chant the Budh mantra ({mercuryMantra}) on Wednesdays, offer green moong, or wear a touch of green as a reminder to speak kindly. These are gentle choices, never requirements.',
        ],
      },
      faq: [
        ['Is Mercury retrograde bad luck?', 'No. It is a reminder to slow down and double-check. Life goes on as usual: read the fine print, keep backups and allow a little extra time.'],
        ['Can I sign a contract or buy a phone during it?', 'If it can wait until after {directDate}, let it wait. If not, go ahead carefully: read every line, keep copies, and check the warranty and return policy.'],
        ['Why do websites give slightly different dates?', 'A station is a slow turn, and the date depends on the time zone. These times are for India (IST). Mercury turns at {retroTime} on {retroDate}, so {windowFrom} is the first whole day of the retrograde.'],
        ['What are the shadow weeks?', 'The weeks before and after, when Mercury covers the same degrees again: {shadowFrom} – {shadowTo} in all. A good time to ease into the retrograde and to settle out of it.'],
      ],
    },
    'lunar-eclipse-february-2027': {
      title: 'Lunar eclipse, 20–21 February 2027',
      metaTitle: 'Lunar eclipse 20–21 February 2027: timings in India (IST), Sutak and meaning',
      description: 'A penumbral lunar eclipse before dawn on {peakDate}, visible across India. Timings in IST, what you will see, whether Sutak applies, and what it means for each sign.',
      short: 'Before dawn on {peakDate}: a gentle penumbral eclipse, visible across India',
      lead: 'In the early hours of {peakDate}, before dawn, the full Moon passes through the Earth’s faint outer shadow. It is a penumbral eclipse, quiet and subtle, and the whole of India can see it.',
      glance: [
        ['Type', 'Penumbral (upachhaya) lunar eclipse'],
        ['Begins', '{p1Time} IST, {peakDate}'],
        ['Greatest eclipse', '{peakTime} IST'],
        ['Ends', '{p4Time} IST'],
        ['Length', '{hours} h {minutes} min'],
        ['Penumbral magnitude', 'About {mag}: nearly the whole Moon is in the outer shadow, but it never enters the dark umbra'],
        ['Visible from India', 'Yes: the start and the greatest eclipse everywhere'],
        ['Moon', '{moonSign} (Western) · {sMoonSign}, {nakshatra} nakshatra (Vedic)'],
      ],
      sections: [
        {
          h: 'What you will see',
          p: [
            'A penumbral eclipse is easy to miss. The Moon passes only through the Earth’s outer shadow, so it does not turn red and no bite is taken out of it. This one is deep, though: around {peakTime} almost the whole Moon is inside the penumbra, and a faint, smoky shading on its northern edge may show to a careful eye. Binoculars help, and so does a photo compared with one taken at the start.',
            'It is completely safe to watch with your eyes, binoculars or a telescope.',
          ],
        },
        {
          h: 'Timings across India',
          p: [
            'Eclipse times are the same everywhere in India; only the Moon’s height in the sky changes. The eclipse begins at {p1Time} with the Moon high in the western sky, is greatest at {peakTime}, and ends at {p4Time}, as dawn breaks.',
            'In the west and north (Mumbai, Ahmedabad, Delhi, Jaipur) the Moon is still above the horizon when the eclipse ends, low in the bright dawn. In the east and north-east (Kolkata, Bhubaneswar, Guwahati) the Moon sets before the end. The greatest eclipse is above the horizon all over India.',
          ],
        },
        {
          h: 'What it means',
          p: [
            'A lunar eclipse falls at full moon and is read as a moment of completion: a good time to rest, reflect and let go of what is finished, rather than to begin something new. A penumbral eclipse is the mildest kind, and many astrologers give it little weight.',
            'The Moon is in {moonSign} in the Western zodiac, and in {sMoonSign} in {nakshatra} nakshatra in the Vedic one. The eclipse comes at the close of Magha Purnima, the full moon of the month of Magha, which tradition keeps for a holy dip, charity and remembering one’s elders.',
          ],
        },
      ],
      do: [
        'Step outside before dawn and look up: it is safe to watch',
        'Spend a few quiet minutes in prayer, chanting or simple gratitude',
        'Use the full moon to finish or let go of one thing',
        'Keep the day after light, and rest if you were up early',
      ],
      dont: [
        'Starting something important on {peakDate} if another day will do',
        'Letting forwarded messages worry you: this eclipse is gentle and harmless',
        'Waking children or elders who need their sleep just to see a faint shading',
      ],
      signsIntro: 'Counted from your sun sign, the eclipsed Moon lights up this house of your chart. A gentle focus for the days around it:',
      houses: {
        1: 'A personal chapter closes: rest, and let a fresh goal wait a few days.',
        2: 'Settle a family money matter or a lingering bill, and speak softly at home.',
        3: 'Finish a pending conversation with a sibling; keep that morning’s travel plans flexible.',
        4: 'Home and mother take centre stage; a quiet evening with family helps.',
        5: 'Let go of a worry about children or a creative block; joy returns with rest.',
        6: 'Wrap up a work backlog and look after your routine; don’t skip sleep.',
        7: 'Clear the air with your partner kindly, and don’t decide anything big in a hurry.',
        8: 'A good time to close old accounts and sort out shared money; skip risky ventures.',
        9: 'A prayer, a visit to elders or a teacher’s advice brings calm.',
        10: 'Something at work completes; let it, and plan the next step a few days later.',
        11: 'Review friendships and goals, and follow up on money owed.',
        12: 'Rest, charity and quiet reflection suit you best.',
      },
      trad: {
        h: 'Sutak and tradition',
        p: [
          'Sutak is usually kept only for an eclipse that is visible, and most panchangs do not keep it for a penumbral (upachhaya) eclipse, because the Moon never enters the Earth’s true shadow. So for this eclipse most families keep their usual cooking, meal and temple routines. If your family observes it anyway, follow your own custom or ask your priest for the timing.',
          'Many people still like to bathe after the eclipse, light a lamp, or give food or clothes in charity, which suits Magha Purnima well.',
          'Two weeks earlier, on {solarDate}, there is an annular solar eclipse. It happens at night in India and cannot be seen here, so no Sutak applies to it either.',
        ],
      },
      faq: [
        ['Will the Moon turn red?', 'No. Only a total eclipse turns the Moon red. In a penumbral eclipse it stays bright, with at most a faint shading around {peakTime}.'],
        ['Is Sutak observed for this eclipse?', 'Usually not: most panchangs keep no Sutak for a penumbral eclipse. Customs vary, so follow your family’s practice.'],
        ['Can I eat, sleep or go out as usual?', 'Yes. Science sees no harm in it, and with no Sutak generally kept for a penumbral eclipse, your normal routine is fine.'],
        ['Why “20–21 February”?', 'The eclipse happens before dawn on {peakDate} in India, in the night that begins on 20 February. In UTC, and on many international sites, it is listed under 20 February.'],
      ],
    },
  },
}
