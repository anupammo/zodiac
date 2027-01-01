// Yearly forecast texts, en: written natively (not translated) to content/yearly/schema.js.
// READ docs/YEARLY_2027.md ("Tone", "For writers", the English sample) and the computed
// facts (node --import ./tests/alias.mjs tools/yearly-facts.mjs) before writing.
// Fill every '' below; set READY = true when done (then tests/unit/yearly-content.test.mjs
// requires every text; until then it checks only the texts already written).
// Plain strings; straight quotes inside are fine, curly ones are preferred for prose.

export const READY = true

export default {
  "meta": {
    "hubTitle": {
      "western": "Horoscope {year}: Yearly Predictions for All 12 Signs",
      "vedic": "Rashifal {year}: Vedic Yearly Horoscope for All 12 Rashis"
    },
    "hubDescription": {
      "western": "Your {year} horoscope, sign by sign: the big themes, best months, key dates and a month-by-month forecast from the real sky.",
      "vedic": "Vedic rashifal {year} for all 12 rashis: Jupiter, Saturn, Rahu and Ketu through the year, best months, key dates and every month."
    },
    "signTitle": {
      "western": "{sign} Horoscope {year}: Monthly Forecast",
      "vedic": "{sign} Rashifal {year}: Vedic {alias} Yearly Horoscope"
    },
    "shareText": {
      "western": "How {year} may unfold for {sign}: the year in short, the best months and every month in detail.",
      "vedic": "The {sign} rashifal for {year}: a Vedic look at the year ahead, month by month."
    }
  },
  "names": {
    "planet": {
      "western": {
        "Sun": {
          "n": "Sun",
          "g": "Sun’s"
        },
        "Mercury": {
          "n": "Mercury",
          "g": "Mercury’s"
        },
        "Venus": {
          "n": "Venus",
          "g": "Venus’s"
        },
        "Mars": {
          "n": "Mars",
          "g": "Mars’s"
        },
        "Jupiter": {
          "n": "Jupiter",
          "g": "Jupiter’s"
        },
        "Saturn": {
          "n": "Saturn",
          "g": "Saturn’s"
        },
        "Rahu": {
          "n": "Rahu",
          "g": "Rahu’s"
        },
        "Ketu": {
          "n": "Ketu",
          "g": "Ketu’s"
        }
      },
      "vedic": {
        "Sun": {
          "n": "Sun",
          "g": "Sun’s"
        },
        "Mercury": {
          "n": "Mercury",
          "g": "Mercury’s"
        },
        "Venus": {
          "n": "Venus",
          "g": "Venus’s"
        },
        "Mars": {
          "n": "Mars",
          "g": "Mars’s"
        },
        "Jupiter": {
          "n": "Jupiter",
          "g": "Jupiter’s"
        },
        "Saturn": {
          "n": "Saturn",
          "g": "Saturn’s"
        },
        "Rahu": {
          "n": "Rahu",
          "g": "Rahu’s"
        },
        "Ketu": {
          "n": "Ketu",
          "g": "Ketu’s"
        }
      }
    },
    "sign": {
      "western": {
        "aries": {
          "n": "Aries",
          "g": "Aries’",
          "l": "in Aries"
        },
        "taurus": {
          "n": "Taurus",
          "g": "Taurus’",
          "l": "in Taurus"
        },
        "gemini": {
          "n": "Gemini",
          "g": "Gemini’s",
          "l": "in Gemini"
        },
        "cancer": {
          "n": "Cancer",
          "g": "Cancer’s",
          "l": "in Cancer"
        },
        "leo": {
          "n": "Leo",
          "g": "Leo’s",
          "l": "in Leo"
        },
        "virgo": {
          "n": "Virgo",
          "g": "Virgo’s",
          "l": "in Virgo"
        },
        "libra": {
          "n": "Libra",
          "g": "Libra’s",
          "l": "in Libra"
        },
        "scorpio": {
          "n": "Scorpio",
          "g": "Scorpio’s",
          "l": "in Scorpio"
        },
        "sagittarius": {
          "n": "Sagittarius",
          "g": "Sagittarius’",
          "l": "in Sagittarius"
        },
        "capricorn": {
          "n": "Capricorn",
          "g": "Capricorn’s",
          "l": "in Capricorn"
        },
        "aquarius": {
          "n": "Aquarius",
          "g": "Aquarius’",
          "l": "in Aquarius"
        },
        "pisces": {
          "n": "Pisces",
          "g": "Pisces’",
          "l": "in Pisces"
        }
      },
      "vedic": {
        "aries": {
          "n": "Mesha",
          "g": "Mesha’s",
          "l": "in Mesha"
        },
        "taurus": {
          "n": "Vrishabha",
          "g": "Vrishabha’s",
          "l": "in Vrishabha"
        },
        "gemini": {
          "n": "Mithuna",
          "g": "Mithuna’s",
          "l": "in Mithuna"
        },
        "cancer": {
          "n": "Karka",
          "g": "Karka’s",
          "l": "in Karka"
        },
        "leo": {
          "n": "Simha",
          "g": "Simha’s",
          "l": "in Simha"
        },
        "virgo": {
          "n": "Kanya",
          "g": "Kanya’s",
          "l": "in Kanya"
        },
        "libra": {
          "n": "Tula",
          "g": "Tula’s",
          "l": "in Tula"
        },
        "scorpio": {
          "n": "Vrishchika",
          "g": "Vrishchika’s",
          "l": "in Vrishchika"
        },
        "sagittarius": {
          "n": "Dhanu",
          "g": "Dhanu’s",
          "l": "in Dhanu"
        },
        "capricorn": {
          "n": "Makara",
          "g": "Makara’s",
          "l": "in Makara"
        },
        "aquarius": {
          "n": "Kumbha",
          "g": "Kumbha’s",
          "l": "in Kumbha"
        },
        "pisces": {
          "n": "Meena",
          "g": "Meena’s",
          "l": "in Meena"
        }
      }
    },
    "house": {
      "1": {
        "n": "1st",
        "o": "1st"
      },
      "2": {
        "n": "2nd",
        "o": "2nd"
      },
      "3": {
        "n": "3rd",
        "o": "3rd"
      },
      "4": {
        "n": "4th",
        "o": "4th"
      },
      "5": {
        "n": "5th",
        "o": "5th"
      },
      "6": {
        "n": "6th",
        "o": "6th"
      },
      "7": {
        "n": "7th",
        "o": "7th"
      },
      "8": {
        "n": "8th",
        "o": "8th"
      },
      "9": {
        "n": "9th",
        "o": "9th"
      },
      "10": {
        "n": "10th",
        "o": "10th"
      },
      "11": {
        "n": "11th",
        "o": "11th"
      },
      "12": {
        "n": "12th",
        "o": "12th"
      }
    },
    "area": {
      "1": "self and fresh starts",
      "2": "money habits and values",
      "3": "communication and learning",
      "4": "home and roots",
      "5": "creativity and joy",
      "6": "daily work and routines",
      "7": "partnerships and close ties",
      "8": "deep change and shared resources",
      "9": "travel, study and big ideas",
      "10": "goals and public life",
      "11": "friends and hopes",
      "12": "rest and inner life"
    },
    "system": {
      "western": "Western (tropical)",
      "vedic": "Vedic (sidereal)"
    }
  },
  "signs": {
    "aries": {
      "western": {
        "headline": "A year of patient self-building, with room to play",
        "summary": [
          "Saturn stays in your sign all year, asking you to shape who you are becoming one steady habit at a time.",
          "For the first part of the year, Jupiter in your 5th house warms creativity, play and the things you make for joy.",
          "Later on, Jupiter moves to your 6th house, and the year grows quietly through useful skills and calmer routines."
        ],
        "love": "With Jupiter in your 5th house for the first part of the year, affection tends to feel lighter and more playful. Notice what makes you laugh with the people close to you, and make room for it. Saturn in your sign may make you more reserved at times; saying plainly what you need keeps closeness honest and easy.",
        "work": "Saturn in your 1st house rewards showing up the same way, day after day. Projects you build slowly this year tend to last. Later on, Jupiter in your 6th house favours tidy systems, useful skills and doing a task well. Keeping a simple note of what comes in and goes out can make everyday choices feel calmer.",
        "wellbeing": "This is a year to treat your energy as something you budget kindly. Saturn in your sign can make tiredness easier to notice, and that is useful information. Regular sleep, time outdoors and a routine you actually enjoy may help more than big resolutions. When Jupiter reaches your 6th house, small daily habits tend to stick.",
        "meta": "Aries horoscope 2027: Saturn in your sign builds patience while Jupiter warms creativity and play. Month-by-month forecast, best months and key dates."
      },
      "vedic": {
        "headline": "Ambition rises while Saturn asks for rest and quiet preparation",
        "summary": [
          "Saturn moves mostly through your 12th house, stepping into your own sign for a middle stretch, and asks for rest and honest self-review.",
          "Jupiter favours your 5th house for much of the year, warming creativity and joy, with a spell in your 4th house for home.",
          "Rahu in your 10th house all year fires up ambition, while Ketu in your 4th asks you to keep home life calm."
        ],
        "love": "Jupiter in your 5th house for much of the year brings warmth to romance, play and creative time with people you love. During its spell in your 4th house, home and family closeness matter more. Saturn moving between your 12th and 1st houses may make you quieter at times. Honest, gentle words help people understand your needs.",
        "work": "Rahu in your 10th house can bring bold goals and fast-moving chances in your work, paid or not. Keep steady routines so speed does not turn into stress. Saturn in your 12th house favours planning and behind-the-scenes effort, and its stretch in your 1st asks you to own your path. Near the end of the year, Jupiter in your 6th favours useful skills.",
        "wellbeing": "Saturn in your 12th house makes rest part of the plan this year. Early nights and quiet time may help more than big resolutions. When Saturn steps into your sign, tiredness may be easier to notice, and that is useful information. Ketu in your 4th house asks for a calm home routine that steadies you.",
        "meta": "Mesha rashifal 2027: Rahu lifts ambition, Jupiter warms creativity and Saturn asks for rest and self-review. Vedic month-by-month forecast and key dates."
      }
    },
    "taurus": {
      "western": {
        "headline": "Home first, quiet rest, then a warm return of joy",
        "summary": [
          "Saturn in your 12th house all year asks for rest, reflection and gently closing chapters you have outgrown.",
          "In the first part of the year, Jupiter in your 4th house brings warmth and growth to home, family and your sense of belonging.",
          "Later, Jupiter moves into your 5th house, and creativity, romance and play may feel brighter as the year goes on."
        ],
        "love": "Jupiter in your 4th house for much of the year makes closeness feel homely: shared meals, quiet evenings and people who feel like family. Once Jupiter reaches your 5th house, romance and fun may feel lighter and more spontaneous. Saturn in your 12th house may make you more private at times; letting people in slowly still counts.",
        "work": "With Saturn in your 12th house, much of your best work may happen behind the scenes. Finishing old projects and tidying loose ends can feel more useful than chasing new ones. Later in the year, Jupiter in your 5th house favours creative ideas and work you genuinely enjoy. A simple, calm plan for everyday spending can help you feel settled.",
        "wellbeing": "Rest is not a luxury for you this year; it is part of the plan. Saturn in your 12th house can make tiredness easier to notice, so early nights and quiet time may help a lot. A cosy, calm home base supports you, and later, playful movement or a creative hobby may lift your energy.",
        "meta": "Taurus horoscope 2027: Saturn asks for rest while Jupiter warms your home, then creativity and joy. Month-by-month forecast, best months and key dates."
      },
      "vedic": {
        "headline": "A settled home, steady friendships and a search for meaning",
        "summary": [
          "Jupiter favours your 4th house for much of the year, bringing comfort to home and family, with a spell in your 3rd for learning.",
          "Saturn in your 11th house supports patient teamwork and long-term hopes, with a middle stretch in your 12th that asks for rest.",
          "Rahu in your 9th house all year stirs a wish for travel, study and fresh beliefs, while Ketu in your 3rd quietens small talk."
        ],
        "love": "Jupiter in your 4th house for much of the year makes home the heart of closeness: shared meals, quiet evenings and people who feel like family. While Jupiter visits your 3rd house, talking and short outings bring warmth. Saturn in your 11th house may narrow your circle to people you truly trust, and that can feel good.",
        "work": "Saturn in your 11th house rewards steady teamwork and realistic long-term plans. During its middle stretch in your 12th, behind-the-scenes work and finishing old tasks suit you. Rahu in your 9th house may pull you towards study, training or work with a wider reach. For a while, Jupiter in your 3rd house favours writing and learning.",
        "wellbeing": "A calm home base supports you this year, as Jupiter favours your 4th house. When Saturn moves into your 12th house for a stretch, rest may need more room than usual. Rahu in your 9th house can make your mind restless for new ideas, so balance it with simple routines and quiet evenings.",
        "meta": "Vrishabha rashifal 2027: Jupiter settles your home, Saturn steadies friendships and Rahu stirs a search for meaning. Vedic monthly forecast and key dates."
      }
    },
    "gemini": {
      "western": {
        "headline": "Curious minds, careful friendships and a home that steadies you",
        "summary": [
          "Saturn in your 11th house all year helps you build steadier friendships and long-term goals, one patient step at a time.",
          "For the first part of the year, Jupiter in your 3rd house boosts learning, writing, conversations and short trips.",
          "Later, Jupiter settles into your 4th house, turning growth towards home, roots and a calmer private life."
        ],
        "love": "Conversation is your love language this year. With Jupiter in your 3rd house, flirting, long chats and sweet messages may come easily. Saturn in your 11th house can make you choosy about who you let close, and that is fine. Later, Jupiter in your 4th house draws warmth inward, towards home and the people you share it with.",
        "work": "Jupiter in your 3rd house favours learning, writing and sharing ideas, so a course or a side project may grow well. Saturn in your 11th house rewards patient teamwork and realistic long-term plans. Later in the year, with Jupiter in your 4th house, working from a settled base or improving your space may matter more.",
        "wellbeing": "Your mind may run fast this year, so give it places to land. Walks, journalling and time away from screens can help. Saturn in your 11th house may make a crowded social calendar feel tiring; smaller gatherings can restore you. Later, a peaceful home routine becomes a quiet source of strength.",
        "meta": "Gemini horoscope 2027: Jupiter sparks learning and ideas, then settles at home, while Saturn steadies friendships. Monthly forecast and key dates."
      },
      "vedic": {
        "headline": "Steady work, curious learning and deeper change below the surface",
        "summary": [
          "Saturn in your 10th house asks for patient effort on your goals, with a middle stretch in your 11th that favours teamwork.",
          "Jupiter favours your 3rd house for much of the year, boosting learning and conversation, with a spell in your 2nd for steady worth.",
          "Rahu in your 8th house all year stirs deep change and curiosity, while Ketu in your 2nd loosens old habits."
        ],
        "love": "Jupiter in your 3rd house for much of the year makes talking and sharing ideas a big part of closeness. During its spell in your 2nd house, kindness and comfort say a lot. Rahu in your 8th house may bring intense feelings or a wish for deeper trust. Honest, calm conversations help you move through them together.",
        "work": "Saturn in your 10th house puts your goals and responsibilities in focus, and patient work may build a lasting reputation. During its middle stretch in your 11th, teamwork and networks tend to help. Jupiter in your 3rd house favours learning and communication, and near the end of the year, in your 4th house, a steadier base at home.",
        "wellbeing": "With Saturn in your 10th house, duties may feel heavy at times, so rest between pushes. Rahu in your 8th house can stir worry or restlessness; journalling, slow breathing or talking with someone you trust may help. Ketu in your 2nd house invites simple food and simple comforts rather than more of everything.",
        "meta": "Mithuna rashifal 2027: Saturn steadies your goals, Jupiter boosts learning and Rahu stirs deep change. Vedic month-by-month forecast and key dates."
      }
    },
    "cancer": {
      "western": {
        "headline": "Building steady ground while your voice and confidence grow",
        "summary": [
          "Saturn in your 10th house all year asks for patient effort on your goals and your place in the wider world.",
          "In the first part of the year, Jupiter in your 2nd house supports your sense of worth and the skills you can rely on.",
          "Later, Jupiter moves into your 3rd house, and learning, writing and everyday conversations may open fresh paths."
        ],
        "love": "With Saturn in your 10th house, busy days may leave less time for closeness, so small, regular moments matter. Jupiter in your 2nd house makes comfort and kindness feel important: a home-cooked meal or a steady presence can say a lot. Later, Jupiter in your 3rd house makes talking easier, and honest chats may bring you closer.",
        "work": "Saturn in your 10th house puts responsibility and long-term goals in focus. Progress may feel slow, yet it tends to build a solid reputation. Jupiter in your 2nd house supports skills that last and steady habits with what you earn and spend. Later, Jupiter in your 3rd house favours writing, learning and sharing ideas.",
        "wellbeing": "With Saturn in your 10th house, pressure from duties may rise, so protect your rest like an appointment. Regular meals, good sleep and a few calm routines may keep you steady. Jupiter in your 2nd house reminds you to enjoy simple comforts. Later in the year, walks and chats with friends can refresh your mind.",
        "meta": "Cancer horoscope 2027: Saturn asks for patient effort on your goals while Jupiter steadies your worth, then your voice. Monthly forecast and key dates."
      },
      "vedic": {
        "headline": "Jupiter visits your sign while relationships take centre stage",
        "summary": [
          "Jupiter favours your 2nd house of values for much of the year, with a spell in your own sign that brings confidence and growth.",
          "Saturn in your 9th house asks for patient study and clear beliefs, with a middle stretch in your 10th that puts goals in focus.",
          "Rahu in your 7th house all year puts partnerships centre stage, while Ketu in your 1st asks you to stay true to yourself."
        ],
        "love": "Rahu in your 7th house makes relationships a big theme this year. You may meet new people, or a familiar bond may start to feel different. Ketu in your sign asks you to stay rooted in who you are. Jupiter in your 2nd house for much of the year makes kindness and steady care feel like the strongest form of love.",
        "work": "Saturn in your 9th house rewards serious study and long-term plans, and its middle stretch in your 10th asks for steady effort on your goals. Rahu in your 7th house may bring new partnerships or collaborators. Jupiter in your 2nd house supports skills that last, and its spell in your 1st favours fresh starts.",
        "wellbeing": "Ketu in your sign may make you feel dreamy or unsure at times, and simple routines help you stay grounded. Jupiter’s spell in your 1st house can lift your spirits and your energy. With Saturn in your 10th house for a stretch, duties may pile up, so protect your rest and keep evenings calm.",
        "meta": "Karka rashifal 2027: Rahu puts partnerships centre stage, Jupiter supports your worth and Saturn deepens study. Vedic monthly forecast and key dates."
      }
    },
    "leo": {
      "western": {
        "headline": "A bright, expansive year of growing into yourself",
        "summary": [
          "Jupiter moves through your own sign for the first part of the year, bringing confidence, warmth and a wish to grow.",
          "Saturn in your 9th house all year asks for patience with study, travel and the beliefs that guide you.",
          "Later, Jupiter moves into your 2nd house, turning growth towards steady skills, self-worth and the things you value."
        ],
        "love": "With Jupiter in your sign for much of the year, your warmth tends to shine, and people may be drawn to it. Let generosity flow both ways: receiving care is part of love too. Saturn in your 9th house may bring serious talks about beliefs or future plans. Later, Jupiter in your 2nd house favours steady, loyal affection.",
        "work": "Jupiter in your 1st house supports fresh starts and taking the lead on projects that reflect who you are. Saturn in your 9th house rewards serious study or training, even if progress feels slow. Later in the year, Jupiter in your 2nd house favours building dependable skills and clearer habits with what comes in and goes out.",
        "wellbeing": "Jupiter in your sign can bring high spirits and a big appetite for life. Enjoy it, and keep routines simple so your energy does not scatter. Saturn in your 9th house may make long trips or heavy studies tiring at times, so pace them. Later, a comfortable daily rhythm and simple pleasures can keep you grounded.",
        "meta": "Leo horoscope 2027: Jupiter in your sign brings confidence and growth while Saturn deepens study and belief. Monthly forecast, best months and key dates."
      },
      "vedic": {
        "headline": "Jupiter in your sign, inner strength and steady progress",
        "summary": [
          "Jupiter favours your own sign for much of the year, bringing warmth and confidence, with a quiet spell in your 12th for rest.",
          "Saturn in your 8th house asks you to face deeper changes patiently, with a middle stretch in your 9th that favours study.",
          "Rahu in your 6th house all year supports hard work and problem-solving, while Ketu in your 12th invites quiet reflection."
        ],
        "love": "With Jupiter in your sign for much of the year, your warmth tends to draw people close. During Jupiter’s spell in your 12th house, love may feel more private and tender. Saturn in your 8th house asks for trust built slowly, so deep talks matter more than grand gestures. Generosity works best when it flows both ways.",
        "work": "Rahu in your 6th house is traditionally seen as helpful for effort and handling challenges, so hard tasks may feel more manageable. Jupiter in your 1st house supports taking the lead on work that reflects who you are. Saturn in your 8th house puts shared responsibilities in focus, and its stretch in your 9th favours training and study.",
        "wellbeing": "Rahu in your 6th house can give you energy for routines, so steady habits may stick this year. Ketu in your 12th house invites quiet time and enough sleep. Saturn in your 8th house may stir deep feelings, and gentle reflection helps. When Jupiter moves through your 12th for a while, rest deeply and let yourself recharge.",
        "meta": "Simha rashifal 2027: Jupiter in your sign brings confidence, Rahu supports hard work and Saturn deepens trust. Vedic month-by-month forecast and key dates."
      }
    },
    "virgo": {
      "western": {
        "headline": "Quiet preparation first, then a fresh chapter in your own sign",
        "summary": [
          "For the first part of the year, Jupiter in your 12th house works quietly, favouring rest, reflection and kindness.",
          "Later, Jupiter enters your own sign, bringing fresh confidence and a natural wish to begin something new.",
          "Saturn in your 8th house all year asks you to face deeper changes slowly, honestly and with patience."
        ],
        "love": "Saturn in your 8th house asks for trust built step by step, so deep talks may matter more than grand gestures. In the first part of the year, Jupiter in your 12th house makes quiet kindness feel meaningful. Once Jupiter reaches your sign, you may feel more open and easier to approach, and new warmth may follow.",
        "work": "Early in the year, with Jupiter in your 12th house, behind-the-scenes work, planning and finishing old tasks tend to suit you. Saturn in your 8th house puts shared responsibilities in focus, and clear agreements help. Later, Jupiter in your 1st house supports stepping forward with your own ideas and starting projects that feel like yours.",
        "wellbeing": "This year begins as a time to rest and recharge. Jupiter in your 12th house favours sleep, stillness and time alone. Saturn in your 8th house may stir deep feelings; writing them down or talking with someone you trust can help. Later, Jupiter in your sign may lift your energy, so build new routines gently.",
        "meta": "Virgo horoscope 2027: Jupiter moves from quiet rest into your sign for a fresh start while Saturn deepens trust. Monthly forecast and key dates."
      },
      "vedic": {
        "headline": "Quiet growth, serious partnerships and a creative spark",
        "summary": [
          "Jupiter moves mostly through your 12th house, favouring rest and reflection, with a spell in your 11th that warms friendships.",
          "Saturn in your 7th house asks for mature, honest work on close ties, with a middle stretch in your 8th that brings deep change.",
          "Rahu in your 5th house all year fires up creativity and romance, while Ketu in your 11th makes big crowds feel less important."
        ],
        "love": "Rahu in your 5th house can make romance and fun feel exciting and new. Enjoy it, and keep your feet on the ground. Saturn in your 7th house asks for honest talk about roles and needs in close ties. During Jupiter’s spell in your 11th house, friends may bring warmth and chances to meet new people.",
        "work": "Saturn in your 7th house makes agreements and teamwork important, and clear terms help. During its middle stretch in your 8th, shared responsibilities may need attention. Rahu in your 5th house favours creative projects and bold ideas. Jupiter in your 12th house supports planning and quiet effort, and near the end of the year, in your sign, a fresh start.",
        "wellbeing": "Jupiter in your 12th house for much of the year makes rest and reflection a real source of strength. Sleep, quiet hobbies and time alone may help. Rahu in your 5th house can bring restless excitement, so keep play joyful rather than risky. Near the end of the year, Jupiter in your sign may lift your energy.",
        "meta": "Kanya rashifal 2027: Saturn matures partnerships, Rahu sparks creativity and Jupiter grows quietly within. Vedic month-by-month forecast and key dates."
      }
    },
    "libra": {
      "western": {
        "headline": "Partnerships grow up while friends and hopes lift you",
        "summary": [
          "Saturn in your 7th house all year asks for honest, mature work on close ties and the agreements you make.",
          "For the first part of the year, Jupiter in your 11th house warms friendships, groups and your hopes for the future.",
          "Later, Jupiter moves into your 12th house, and rest, reflection and quiet kindness become sources of growth."
        ],
        "love": "Saturn in your 7th house makes relationships feel serious this year. Commitments may be tested, and that can show what truly holds. A partner, if you have one, may want clearer roles or plans. Friends bring lightness while Jupiter is in your 11th house. Later, with Jupiter in your 12th house, quiet tenderness speaks louder than words.",
        "work": "With Saturn in your 7th house, working with others needs clear agreements and fair give-and-take. Jupiter in your 11th house supports teamwork, networking and shared goals in the first part of the year. Later, Jupiter in your 12th house favours behind-the-scenes work, planning and finishing what you started before beginning something new.",
        "wellbeing": "Balancing your needs with other people’s may be the quiet theme of your year. Saturn in your 7th house can make you feel responsible for everyone, so notice when to step back. Time with friends may lift your mood early on. Later, Jupiter in your 12th house invites deep rest, quiet hobbies and gentle evenings.",
        "meta": "Libra horoscope 2027: Saturn matures your close ties while Jupiter warms friendships, then your inner life. Month-by-month forecast and key dates."
      },
      "vedic": {
        "headline": "Friends lift your hopes while home and routines need care",
        "summary": [
          "Jupiter favours your 11th house for much of the year, warming friendships and hopes, with a spell in your 10th that lifts your goals.",
          "Saturn in your 6th house rewards steady routines, with a middle stretch in your 7th that asks for maturity in close ties.",
          "Rahu in your 4th house all year draws attention to home and roots, while Ketu in your 10th loosens your grip on ambition."
        ],
        "love": "Jupiter in your 11th house for much of the year makes friends a warm part of your love life, and new connections may start in shared circles. When Saturn moves into your 7th house for a stretch, commitments may feel more serious. Rahu in your 4th house draws focus home, so shared space and family ties matter more.",
        "work": "Saturn in your 6th house is traditionally seen as helpful for steady work, so careful routines may bring results. During Jupiter’s spell in your 10th house, your efforts may be noticed. Ketu in your 10th can make titles feel less important than meaning. Near the end of the year, Jupiter in your 12th house favours planning and finishing before starting again.",
        "wellbeing": "Saturn in your 6th house makes routine a real friend this year: regular sleep, movement and simple meals may help you feel strong. Rahu in your 4th house can make home feel restless at times, so small, calming habits help. Time with friends, while Jupiter is in your 11th house, can lift your spirits.",
        "meta": "Tula rashifal 2027: Jupiter warms friendships, Saturn builds steady routines and Rahu turns your focus home. Vedic month-by-month forecast and key dates."
      }
    },
    "scorpio": {
      "western": {
        "headline": "Rising goals, steadier routines and friends who cheer you on",
        "summary": [
          "In the first part of the year, Jupiter in your 10th house shines a light on your goals and public life.",
          "Saturn in your 6th house all year rewards careful routines, steady work and respect for your need to rest.",
          "Later, Jupiter moves into your 11th house, and friendships, groups and long-term hopes may grow warmly."
        ],
        "love": "With Jupiter in your 10th house early on, busy goals may compete with time for closeness, so small, regular gestures help. Saturn in your 6th house shows love through everyday care, like helping with tasks or keeping promises. Later, Jupiter in your 11th house brings warmth through friends, and new connections may begin in shared circles.",
        "work": "Jupiter in your 10th house supports your aims, and steady efforts may be noticed in the first part of the year. Saturn in your 6th house rewards doing tasks well and pacing yourself. Later, Jupiter in your 11th house favours teamwork, networks and planning for the future with people who share your vision.",
        "wellbeing": "Saturn in your 6th house makes routine your friend this year. Regular sleep, simple meals and steady movement may help you feel strong. Try not to treat rest as something you earn only after the work is done. Later in the year, time with friends and shared hobbies can lift your energy in a lighter way.",
        "meta": "Scorpio horoscope 2027: Jupiter lifts your goals, then your friendships, while Saturn builds steady routines. Monthly forecast, best months and key dates."
      },
      "vedic": {
        "headline": "Courage, rising goals and patient, meaningful joy",
        "summary": [
          "Jupiter favours your 10th house for much of the year, supporting your goals, with a spell in your 9th that widens your horizons.",
          "Saturn in your 5th house asks for patience with creativity and romance, with a middle stretch in your 6th that favours steady routines.",
          "Rahu in your 3rd house all year boosts courage and communication, while Ketu in your 9th invites you to question old beliefs."
        ],
        "love": "Saturn in your 5th house can make romance slower and more serious, yet also more lasting. Fun still matters, even in small doses. Rahu in your 3rd house makes you bolder about speaking up, so say what you feel kindly. During Jupiter’s spell in your 9th house, shared learning or travel may bring you closer to someone.",
        "work": "Jupiter in your 10th house for much of the year shines a light on your aims, and steady effort may be noticed. Rahu in your 3rd house is traditionally seen as helpful for courage and initiative. When Saturn moves into your 6th house for a stretch, careful routines and doing tasks well tend to bring results.",
        "wellbeing": "Rahu in your 3rd house can bring extra energy and drive, and active hobbies and walks may help you use it well. Saturn’s stretch in your 6th house rewards regular sleep and steady habits. Ketu in your 9th house may make big questions feel unsettled; quiet reading and reflection can bring calm.",
        "meta": "Vrishchika rashifal 2027: Jupiter lifts your goals, Rahu boosts courage and Saturn asks for patient joy. Vedic month-by-month forecast and key dates."
      }
    },
    "sagittarius": {
      "western": {
        "headline": "Big horizons, patient joy and a path that opens up",
        "summary": [
          "For the first part of the year, Jupiter in your 9th house widens your world through travel, study and big ideas.",
          "Saturn in your 5th house all year asks for patience and care with creativity, romance and the things you enjoy.",
          "Later, Jupiter moves into your 10th house, and your goals and public life may gain new momentum."
        ],
        "love": "Saturn in your 5th house can make romance feel slower and more serious, yet also more meaningful. Fun still matters, so plan it if you need to. Jupiter in your 9th house may bring connection through travel, learning or shared beliefs. Later, busy goals may take more of your time, so keep small habits of closeness in your week.",
        "work": "Jupiter in your 9th house supports study, teaching, travel and work that has meaning for you. Saturn in your 5th house rewards steady practice with creative skills. Later in the year, Jupiter in your 10th house shines on your aims, and taking on responsibility you care about may feel natural and rewarding.",
        "wellbeing": "Your restless spirit may feel well fed this year. Jupiter in your 9th house loves new places and ideas, so give yourself room to explore. Saturn in your 5th house reminds you that play is good for you, even in small doses. Later, as goals grow busier, regular rest keeps your enthusiasm steady.",
        "meta": "Sagittarius horoscope 2027: Jupiter widens your horizons, then lifts your goals, while Saturn asks for patient joy. Monthly forecast and key dates."
      },
      "vedic": {
        "headline": "Wider horizons, a steadier home and careful words",
        "summary": [
          "Jupiter favours your 9th house for much of the year, widening your world, with a spell in your 8th that brings deep renewal.",
          "Saturn in your 4th house asks you to strengthen your home base, with a middle stretch in your 5th that asks for patient joy.",
          "Rahu in your 2nd house all year stirs a strong wish for security, while Ketu in your 8th helps you release old fears."
        ],
        "love": "Saturn in your 4th house puts home and family at the centre, and shared responsibilities may need clear, calm talk. During its stretch in your 5th house, romance may feel slower but more meaningful. Rahu in your 2nd house gives your words extra weight, so choose them kindly. Jupiter in your 9th house may bring connection through travel or learning.",
        "work": "Jupiter in your 9th house supports study, teaching and meaningful work for much of the year. During its spell in your 8th, research and sorting out shared arrangements suit you. Rahu in your 2nd house may push you to build security fast, but steady choices work better. Near the end of the year, Jupiter in your 10th lifts your goals.",
        "wellbeing": "Saturn in your 4th house asks for a calm, steady home base, so small improvements at home may help your mood. Rahu in your 2nd house can make the pull towards comfort stronger; simple, regular meals and routines keep you balanced. Ketu in your 8th house helps you let go of old worries, one at a time.",
        "meta": "Dhanu rashifal 2027: Jupiter widens your horizons, Saturn steadies your home and Rahu stirs a wish for security. Vedic monthly forecast and key dates."
      }
    },
    "capricorn": {
      "western": {
        "headline": "Deep renewal, a steadier home and wider horizons ahead",
        "summary": [
          "Saturn in your 4th house all year asks you to strengthen your home base and care for your roots patiently.",
          "In the first part of the year, Jupiter in your 8th house supports deep change, trust and letting go of old fears.",
          "Later, Jupiter moves into your 9th house, and travel, learning and fresh beliefs may open your view of life."
        ],
        "love": "Jupiter in your 8th house early on makes closeness feel deeper and more honest. Trust can grow when you share what you usually keep hidden. Saturn in your 4th house brings focus to home and family, and shared responsibilities may need clear talk. Later, Jupiter in your 9th house brings lightness through travel or shared learning.",
        "work": "With Saturn in your 4th house, home matters may take more of your time, so steady planning helps. Jupiter in your 8th house favours research, deeper work and sorting out shared arrangements carefully. Later in the year, Jupiter in your 9th house supports study, training and work that connects you with new people and ideas.",
        "wellbeing": "Saturn in your 4th house asks for a calm, steady base, so small improvements at home may help your mood. Jupiter in your 8th house early on invites you to let go of old worries; talking or journalling can help. Later, fresh air, travel or a new subject to learn may refresh your mind.",
        "meta": "Capricorn horoscope 2027: Saturn steadies your home while Jupiter brings deep renewal, then wider horizons. Month-by-month forecast and key dates."
      },
      "vedic": {
        "headline": "A year of personal reinvention, steady effort and deeper trust",
        "summary": [
          "Rahu in your own sign all year fires up a wish to reinvent yourself, while Ketu in your 7th asks for balance in close ties.",
          "Saturn in your 3rd house is traditionally seen as helpful for effort and courage, with a middle stretch in your 4th focused on home.",
          "Jupiter favours your 8th house for much of the year, supporting deep change, with a spell in your 7th that warms partnerships."
        ],
        "love": "Rahu in your sign may make you restless for change, and Ketu in your 7th house can make close ties feel uncertain at times. Honest talk about what you both need helps. During Jupiter’s spell in your 7th house, relationships may feel warmer and more generous. Jupiter in your 8th house invites deeper trust and closeness.",
        "work": "Saturn in your 3rd house rewards steady effort, careful communication and learning by doing. Rahu in your 1st house may push you to take bold new steps, so one clear aim can keep your energy from scattering. During Jupiter’s spell in your 7th house, partnerships and teamwork may help. Saturn’s stretch in your 4th house brings home matters into your plans.",
        "wellbeing": "Rahu in your sign can bring high energy and restlessness in turns. Regular sleep and a simple daily rhythm help you stay steady. Saturn in your 3rd house supports habits you can keep, and when it moves into your 4th house for a stretch, a calm home routine matters more. Jupiter in your 8th invites letting go of old stress.",
        "meta": "Makara rashifal 2027: Rahu in your sign sparks reinvention, Saturn rewards steady effort and Jupiter deepens trust. Vedic monthly forecast and key dates."
      }
    },
    "aquarius": {
      "western": {
        "headline": "Warm partnerships, careful words and a deeper kind of growth",
        "summary": [
          "For the first part of the year, Jupiter in your 7th house brings warmth and growth to partnerships and close ties.",
          "Saturn in your 3rd house all year asks for careful communication and patient learning, one step at a time.",
          "Later, Jupiter moves into your 8th house, supporting deep change, trust and a quiet fresh start within."
        ],
        "love": "Jupiter in your 7th house for much of the year makes connection feel generous. Existing bonds may deepen, and new people may come into your life. Saturn in your 3rd house asks you to choose words with care, and a kind message can matter a lot. Later, Jupiter in your 8th house invites deeper trust and honesty.",
        "work": "Jupiter in your 7th house favours teamwork, partnerships and working closely with others in the first part of the year. Saturn in your 3rd house rewards careful writing, steady study and keeping your word. Later, Jupiter in your 8th house supports research, deeper projects and sorting out shared arrangements with care.",
        "wellbeing": "Your mind may feel busy with details this year, as Saturn in your 3rd house asks for focus. Short breaks, walks and less screen time can help. Time with people you trust supports you while Jupiter is in your 7th house. Later, reflection and letting go of old stress may feel especially useful.",
        "meta": "Aquarius horoscope 2027: Jupiter warms partnerships, then deepens trust, while Saturn asks for careful words. Month-by-month forecast and key dates."
      },
      "vedic": {
        "headline": "Warm partnerships, steady ground and a quiet inner journey",
        "summary": [
          "Jupiter favours your 7th house for much of the year, warming partnerships, with a spell in your 6th that favours useful routines.",
          "Saturn in your 2nd house asks for steady habits with what you value, with a middle stretch in your 3rd that rewards effort.",
          "Rahu in your 12th house all year draws you towards rest, reflection and faraway places, while Ketu in your 6th loosens routines."
        ],
        "love": "Jupiter in your 7th house for much of the year brings warmth and generosity to close ties; new people may enter your life, or existing bonds may deepen. Saturn in your 2nd house makes love feel practical: kept promises and shared plans. Rahu in your 12th house may make you crave private time, so explain it gently.",
        "work": "During Jupiter’s spell in your 6th house, improving how you work and building useful skills tend to help. Jupiter in your 7th house favours collaboration and fair agreements. Saturn in your 2nd house rewards patient, steady habits with resources, and its stretch in your 3rd supports careful writing and study.",
        "wellbeing": "Rahu in your 12th house can make sleep and rest feel more important, or harder to settle into. Calm evenings and fewer late-night screens may help. Ketu in your 6th house can make routines slip, so keep a few simple habits. Jupiter’s spell in your 6th favours small, healthy changes that stick.",
        "meta": "Kumbha rashifal 2027: Jupiter warms partnerships, Saturn steadies your ground and Rahu draws you inward. Vedic month-by-month forecast and key dates."
      }
    },
    "pisces": {
      "western": {
        "headline": "Gentle routines, steady ground and closer ties ahead",
        "summary": [
          "In the first part of the year, Jupiter in your 6th house favours useful skills, tidy routines and helping others.",
          "Saturn in your 2nd house all year asks for steady, simple habits with what you own, earn and value.",
          "Later, Jupiter moves into your 7th house, bringing warmth and growth to partnerships and close ties."
        ],
        "love": "Saturn in your 2nd house makes love feel practical this year: a steady presence, kept promises and shared plans. Jupiter in your 6th house shows care through small daily help. Later, Jupiter in your 7th house brings warmth to partnerships, and new or existing bonds may feel more generous and hopeful.",
        "work": "Jupiter in your 6th house supports improving how you work, paid or not, and building skills that make daily tasks easier. Saturn in your 2nd house rewards patience and simple, steady habits with resources. Later in the year, Jupiter in your 7th house favours partnerships, collaboration and agreements made in good faith.",
        "wellbeing": "Jupiter in your 6th house makes this a good year for small, healthy habits to stick. Gentle movement, regular meals and enough sleep may help you feel steady. Saturn in your 2nd house reminds you that comfort does not need to be costly. Later, time with people close to you can feed your spirit.",
        "meta": "Pisces horoscope 2027: Jupiter builds gentle routines, then warms partnerships, while Saturn steadies your ground. Monthly forecast and key dates."
      },
      "vedic": {
        "headline": "Patient self-building, helpful routines and hopes that grow",
        "summary": [
          "Saturn moves mostly through your own sign, asking for patience and steady habits, with a middle stretch in your 2nd house of values.",
          "Jupiter favours your 6th house for much of the year, supporting routines, with a spell in your 5th that brings creativity and joy.",
          "Rahu in your 11th house all year is traditionally seen as supportive for friends and hopes, while Ketu in your 5th asks for simple joys."
        ],
        "love": "Saturn in your sign may make you more reserved at times; saying plainly what you need keeps closeness honest. During Jupiter’s spell in your 5th house, romance and play may feel lighter. Rahu in your 11th house brings new people through friends and groups. Ketu in your 5th house reminds you that simple, quiet fun is enough.",
        "work": "Saturn in your 1st house rewards showing up the same way, day after day, and projects built slowly this year tend to last. Jupiter in your 6th house favours useful skills and tidy systems. Rahu in your 11th house can grow your network quickly. During Saturn’s stretch in your 2nd house, steady habits with resources help.",
        "wellbeing": "With Saturn in your sign, tiredness may be easier to notice, and that is useful information. Regular sleep and gentle routines may help more than big resolutions. Jupiter in your 6th house makes small daily habits more likely to stick. Ketu in your 5th house invites calm, simple pleasures over busy plans.",
        "meta": "Meena rashifal 2027: Saturn in your sign builds patience, Jupiter supports routines and Rahu grows your hopes. Vedic month-by-month forecast and key dates."
      }
    }
  },
  "hub": {
    "western": {
      "intro": [
        "Your {year} horoscope starts with the real sky. We calculated where the Sun, Mercury, Venus, Mars, Jupiter and Saturn move this year, then read those movements from each sign using whole-sign houses. The result is a short summary of your year, your best months, the months to pace yourself and a detailed forecast for every month.",
        "Enter your date of birth above to find your sign, or pick it from the grid. Each month gets an energy level from 1 to 5, compared only with the rest of your own year. A Focus month is not a bad month; it simply asks for more care. Read the forecast as a guide for reflection, not a fixed script."
      ],
      "sky": [
        "Jupiter, the planet linked with growth and generosity, spends the first part of {year} in Leo. It turns direct on 13 April after a retrograde that began in December, then moves into Virgo on 26 July and stays there for the rest of the year. Themes of confidence and creativity tend to give way to skill, care and useful work.",
        "Saturn spends all of {year} in Aries, the sign of beginnings. It is a year for building courage with patience and turning bold ideas into steady habits. Saturn turns retrograde on 9 August and direct again on 24 December, which makes the autumn a natural time to review what you have started.",
        "The year has five eclipses: an annular solar eclipse on 6 February, lunar eclipses on 21 February, 18 July and 17 August, and a total solar eclipse on 2 August. Mercury turns retrograde three times, from 9 February to 3 March, from 10 June to 5 July and from 7 to 28 October. Mars is retrograde from 10 January to 1 April."
      ],
      "faq": [
        [
          "How is the {year} horoscope made?",
          "We calculate the real positions of the planets for {year} and read them by whole-sign houses from each sign. Texts are written for every planet in every house, and the computed sky decides which ones appear in each month of your forecast."
        ],
        [
          "Should I read my Sun sign or my rising sign?",
          "These pages are written for your Sun sign, the sign you get from your date of birth. If you also know your rising sign, reading that page too can add a helpful second view of your year."
        ],
        [
          "What do Ease, Steady and Focus mean?",
          "They compare each month with the rest of your own year. Ease months tend to flow more smoothly, Steady months are balanced, and Focus months ask for more care and patience. No month is simply good or bad."
        ],
        [
          "When is Mercury retrograde in {year}?",
          "Mercury is retrograde three times in {year}: from 9 February to 3 March, from 10 June to 5 July and from 7 to 28 October. These stretches suit reviewing, rechecking and finishing work rather than rushing into new starts."
        ],
        [
          "What is the difference between the Western and Vedic forecasts?",
          "The Western forecast uses the tropical zodiac, which follows the seasons. The Vedic rashifal uses the sidereal zodiac, which follows the stars and sits about 24 degrees behind in {year}. Signs, houses and best months can differ, so each has its own pages."
        ]
      ]
    },
    "vedic": {
      "intro": [
        "Rashifal {year} follows the real sidereal sky. We calculated the movements of the Sun, Mercury, Venus, Mars, Jupiter, Saturn, Rahu and Ketu for the year with the Lahiri ayanamsa, then read them from each rashi using whole-sign houses. Each page gives a short summary, your best months, the months to pace yourself and a detailed forecast for every month.",
        "Rashifal is traditionally read from your Moon sign, so choose that rashi in the grid if you know it. Your date of birth gives your sidereal Sun sign, which is also worth reading. Each month has an energy level from 1 to 5, compared only with the rest of your own year. Treat it as a guide for reflection, not a fixed outcome."
      ],
      "sky": [
        "Jupiter, known as Guru, begins {year} in Simha. Moving backwards, it returns to Karka on 25 January and turns direct on 13 April. It enters Simha again on 26 June and moves into Kanya on 26 November. This back-and-forth means many rashis feel two different Jupiter themes in one year.",
        "Saturn, known as Shani, starts the year in Meena and enters Mesha on 3 June. It turns retrograde on 9 August, slips back into Meena on 20 October and turns direct on 24 December. For many rashis, the middle of the year gives a first taste of a Saturn theme that returns in the years ahead.",
        "Rahu stays in Makara and Ketu in Karka for the whole of {year}, so their themes stay steady all year. There are five eclipses: solar eclipses on 6 February and 2 August, and lunar eclipses on 21 February, 18 July and 17 August. The total solar eclipse of 2 August falls in Karka, the rashi Ketu is moving through."
      ],
      "faq": [
        [
          "How is Rashifal {year} calculated?",
          "We compute the sidereal positions of the grahas for {year} with the Lahiri ayanamsa, with Rahu and Ketu as mean nodes. Houses are counted whole-sign from each rashi, and the computed sky decides which texts appear in each month of the forecast."
        ],
        [
          "Should I read my Moon sign or my Sun sign?",
          "Vedic rashifal is traditionally read from the Moon sign, the rashi the Moon was in when you were born. Your date of birth alone gives your sidereal Sun sign. Reading both pages can give you a fuller picture of your year."
        ],
        [
          "Why do Vedic dates differ from Western ones?",
          "The Vedic zodiac is sidereal, tied to the stars, and sits about 24 degrees behind the Western tropical zodiac in {year}. So planets change rashi on different dates, and your houses and best months may differ too."
        ],
        [
          "Is Saturn entering Mesha in {year} a big change?",
          "Saturn visits Mesha from 3 June to 19 October, then returns to Meena. For many rashis it is a first preview of a theme that grows in the years ahead. Read it as a time to notice, learn and prepare, not a reason to worry."
        ],
        [
          "When is Makar Sankranti in {year}?",
          "Makar Sankranti, when the Sun enters sidereal Makara, falls on the evening of 14 January {year}, India time. Some printed panchangs may give a slightly different time. In the tradition, it marks the start of the Sun’s northward journey."
        ]
      ]
    }
  },
  "month": {
    "title": {
      "1": [
        "A Fresh Start, Your Way",
        "Putting Yourself First, Kindly"
      ],
      "2": [
        "What You Value Most",
        "Steady Ground, Simple Comforts"
      ],
      "3": [
        "Words, Ideas and Small Trips",
        "Say It Clearly"
      ],
      "4": [
        "Coming Home to Yourself",
        "Roots and Quiet Rooms"
      ],
      "5": [
        "Create, Then Pause",
        "Room to Play"
      ],
      "6": [
        "Tidy Days, Clear Mind",
        "Small Habits, Real Change"
      ],
      "7": [
        "Meeting People Halfway",
        "Side by Side"
      ],
      "8": [
        "Going Deeper",
        "Letting Go to Grow"
      ],
      "9": [
        "Wider Horizons",
        "Learn Something New"
      ],
      "10": [
        "Steady Steps Forward",
        "Showing Up, Your Way"
      ],
      "11": [
        "Friends and Future Hopes",
        "Your People, Your Plans"
      ],
      "12": [
        "Rest and Reflect",
        "A Quiet Reset"
      ]
    },
    "intro": {
      "1": [
        "The Sun moves through your 1st house, the part of the chart linked with you: your body, your style and how you begin things. It is a natural time to check in with yourself and set a fresh intention for the months ahead.",
        "With the Sun in your 1st house, the spotlight turns towards you. You may feel more visible and more ready to act on your own ideas. Let that energy shape one small personal goal rather than ten.",
        "This month the Sun crosses your 1st house, a yearly reset of sorts. Your energy tends to rise, and people may notice you more. It is a good time to refresh how you present yourself, inside and out."
      ],
      "2": [
        "The Sun lights your 2nd house of values and resources. Attention may turn to what you own, what you earn and what you truly care about. It is a good month to notice which everyday comforts actually feel worth it.",
        "With the Sun in your 2nd house, the month tends to feel grounded and practical. Your skills and values are in focus. Taking stock of what you have, rather than what you lack, can bring a calm kind of confidence.",
        "The Sun moves through your 2nd house, linked with self-worth and the things you build slowly. You may want steadier routines and simple pleasures. A tidy look at how you use your time and money can feel surprisingly freeing."
      ],
      "3": [
        "The Sun moves through your 3rd house of communication and learning. Messages, short trips and everyday conversations may pick up. It is a natural time to write that note, ask that question or learn a small new skill.",
        "With the Sun in your 3rd house, your mind tends to feel quick and curious. Neighbours, classmates or people you chat with every day may matter more than usual. Saying things simply helps your ideas travel further.",
        "This month the Sun crosses your 3rd house, the part of the chart linked with ideas and local life. A short outing, a good book or an honest chat can refresh you. Notice which conversations leave you feeling lighter."
      ],
      "4": [
        "The Sun settles into your 4th house of home and roots. Your attention may turn inward, towards the place you live and the people who feel like family. It is a good month to make your space a little kinder to you.",
        "With the Sun in your 4th house, private life tends to need more of your time. Old memories or family matters may surface gently. Simple things, like a shared meal or a tidy corner, can restore a sense of belonging.",
        "The Sun moves through your 4th house, the quiet base of your chart. It is a natural time to rest, sort out something at home or reconnect with where you come from, in whatever way feels right to you."
      ],
      "5": [
        "The Sun lights up your 5th house of creativity, play and self-expression. It is a month to follow what genuinely interests you and to share it, whether that is a project, a skill or simply more laughter with people you enjoy.",
        "With the Sun in your 5th house, joy becomes a priority rather than an extra. Hobbies, games and creative work may feel especially rewarding. Let yourself enjoy something without needing a reason or a result.",
        "The Sun moves through your 5th house, linked with fun, romance and the things you make. You may feel bolder about showing what you love. A small creative risk, taken for the pleasure of it, can lift the whole month."
      ],
      "6": [
        "The Sun moves through your 6th house of daily work and routines. It is a practical month, good for sorting lists, improving habits and taking care of the basics. Small, steady fixes now can make the rest of the season easier.",
        "With the Sun in your 6th house, your attention tends to turn to how your days actually run. Work, paid or not, may ask for more care. A simpler routine and regular rest can help you feel more in control.",
        "This month the Sun crosses your 6th house, linked with service, everyday habits and useful skills. It is a good time to notice what drains you and what supports you, then adjust one small thing at a time."
      ],
      "7": [
        "The Sun moves into your 7th house of partnerships and close ties. Other people may take more of the spotlight this month. It is a natural time to listen well, share plans and meet someone halfway when it matters.",
        "With the Sun in your 7th house, one-to-one connections come into focus: friends, a partner if you have one, and people you work with. Working together may get more done than going it alone this month.",
        "The Sun lights your 7th house, the part of the chart linked with agreements and the people you stand beside. You may learn a lot about yourself through others now. Fairness and honest give-and-take tend to go a long way."
      ],
      "8": [
        "The Sun moves through your 8th house of change and shared resources. It is a month for going below the surface, whether that means a deeper talk, a clear-out or an honest look at what you share with others.",
        "With the Sun in your 8th house, feelings may run deeper than usual. This is a natural time to let go of something you have outgrown. Quiet, private time can help you understand what you really want next.",
        "This month the Sun crosses your 8th house, linked with trust, closeness and renewal. Things you usually keep hidden may ask for attention. Being gentle and patient with yourself can turn this into a month of real growth."
      ],
      "9": [
        "The Sun moves through your 9th house of travel, study and big ideas. Your world may feel ready to grow a little wider. It is a good month to read, plan a trip or explore a subject that fascinates you.",
        "With the Sun in your 9th house, curiosity tends to pull you beyond the everyday. A course, a long conversation or a visit somewhere new can refresh your view of life. Let yourself ask bigger questions than usual.",
        "The Sun lights your 9th house, the part of the chart linked with meaning and learning. It is a natural time to step back and see the bigger picture. A teacher, a mentor or a good book may offer a helpful new angle."
      ],
      "10": [
        "The Sun moves through your 10th house, the part of the chart linked with your aims and how you show up in the wider world. It is a natural time to look at where you want to go this year and to take one visible step towards it.",
        "With the Sun in your 10th house, your goals and public life come into focus. Effort you put in now tends to be seen. It is a good month to take responsibility for something that truly matters to you.",
        "This month the Sun crosses your 10th house, linked with ambition, reputation and the path you are on. You may feel more driven or more visible than usual. Steady, honest work tends to speak for itself now."
      ],
      "11": [
        "The Sun moves through your 11th house of friends and hopes. Groups, communities and people who share your interests may bring fresh energy. It is a good month to say your wishes out loud and see who wants to help.",
        "With the Sun in your 11th house, the future feels worth planning for. Friendships and teamwork tend to flow more easily. Reconnecting with an old friend or joining a shared project can lift your spirits.",
        "The Sun lights your 11th house, linked with networks, goodwill and long-term dreams. It is a natural time to look at where you are heading and who you would like beside you along the way."
      ],
      "12": [
        "The Sun moves through your 12th house of rest and inner life. Energy may feel lower or more inward than usual, and that is fine. It is a good month to slow down, finish old business and recharge before a fresh cycle begins.",
        "With the Sun in your 12th house, quiet time tends to feel more useful than noise. Dreams, reflection and small acts of kindness may matter more now. Resting well is a real gift to the months ahead.",
        "This month the Sun crosses your 12th house, the last house of the chart. It is a natural time to let go, tidy up loose ends and listen to what your inner voice has been quietly saying."
      ]
    },
    "lean": {
      "1": [
        "One small promise to yourself, kept every day",
        "Trying a fresh look, habit or hobby",
        "Saying clearly what you want this month"
      ],
      "2": [
        "Enjoying simple comforts you already have",
        "Noticing what truly feels worth your time",
        "A slow, simple pleasure you can savour"
      ],
      "3": [
        "Writing down your ideas before they slip away",
        "A short trip or a long, easy chat",
        "Asking one good question and really hearing the answer"
      ],
      "4": [
        "Making one corner of your home feel restful",
        "Time with people who feel like family",
        "An evening at home with nowhere to rush to"
      ],
      "5": [
        "Making something just because you enjoy it",
        "More play, laughter and unplanned fun",
        "Sharing something you made with someone who will enjoy it"
      ],
      "6": [
        "One small habit that makes your days smoother",
        "Finishing a task you have been putting off",
        "Tidying one small space you use every day"
      ],
      "7": [
        "Listening fully before you answer",
        "Working with someone instead of alone",
        "Thanking someone who shows up for you"
      ],
      "8": [
        "Letting go of one thing you have outgrown",
        "An honest talk that clears the air",
        "Writing down a worry, then choosing one small next step"
      ],
      "9": [
        "Learning something new just for the joy of it",
        "Planning a trip, even a short one",
        "Reading or listening to a view unlike your own"
      ],
      "10": [
        "One clear goal, shared with someone who cheers you on",
        "Taking one visible step towards a goal",
        "Noting one thing you have done well this month"
      ],
      "11": [
        "Reaching out to a friend you miss",
        "Joining a group that shares your interests",
        "Saying yes to a group plan that sounds fun"
      ],
      "12": [
        "Early nights and unhurried mornings",
        "Quiet time to reflect and recharge",
        "A quiet walk or sit, with your phone put away"
      ]
    },
    "gentle": {
      "1": [
        "Being harder on yourself than you would be on a friend",
        "Rushing into things just to feel in control",
        "Treating every small setback as a verdict on you"
      ],
      "2": [
        "Measuring your worth by what you own",
        "Holding too tightly to how things have always been",
        "Comparing what you have with what others show"
      ],
      "3": [
        "Sending messages while you are still upset",
        "Saying yes to more plans than you can manage",
        "Jumping to conclusions from one short message"
      ],
      "4": [
        "Old tensions at home that need patience",
        "Carrying everyone else’s worries as your own",
        "Saying everything is fine when you need a rest"
      ],
      "5": [
        "Turning fun into another thing to get right",
        "Taking playful teasing too seriously",
        "Waiting to feel perfect before you share an idea"
      ],
      "6": [
        "Packing every hour until there is no room to rest",
        "Small irritations in your daily work",
        "Skipping breaks to squeeze in one more task"
      ],
      "7": [
        "Reading every pause in a close relationship as a problem",
        "Needing to win every disagreement",
        "Agreeing just to keep the peace"
      ],
      "8": [
        "Digging into worries late at night",
        "Trying to control what others choose to share",
        "Keeping score in close ties"
      ],
      "9": [
        "Assuming your view is the only right one",
        "Big plans that skip the small first steps",
        "Taking on big plans before checking the details"
      ],
      "10": [
        "Pushing for results before the ground is ready",
        "Measuring yourself against other people’s progress",
        "Letting one tough day decide how you see your goals"
      ],
      "11": [
        "Stretching yourself thin for every group you belong to",
        "Expecting friends to read your mind",
        "Feeling left out when plans change"
      ],
      "12": [
        "Hiding away when you could ask for support",
        "Staying up late with worries that can wait",
        "Filling every quiet moment so you do not have to feel"
      ]
    }
  },
  "planet": {
    "Mercury": {
      "1": [
        "Mercury moves through your 1st house, sharpening your words and quickening your thoughts. You may find it easier to explain what you want and why. It is a handy time to introduce yourself somewhere new or update how you describe what you do.",
        "With Mercury in your 1st house, your mind tends to feel busy and bright. Ideas may come faster than you can use them, so jot them down somewhere safe. People may listen more closely when you speak plainly and warmly."
      ],
      "2": [
        "Mercury in your 2nd house turns your thinking towards practical matters: what you own, what you use and what you value. It is a handy time to sort paperwork, compare options calmly and talk openly about what matters to you.",
        "With Mercury moving through your 2nd house, clear thinking about everyday resources comes more easily. Making a simple list of what you have, and of what you actually need, may bring an unexpected sense of calm."
      ],
      "3": [
        "Mercury feels at home in your 3rd house of communication. Conversations, messages and short trips may fill your days. It is a good time to learn a small skill, read widely or reconnect with people who live nearby.",
        "With Mercury in your 3rd house, your curiosity tends to run high. You may enjoy puzzles, writing or lively chats over tea. Saying what you think, kindly and clearly, can make everyday plans run more smoothly."
      ],
      "4": [
        "Mercury moves through your 4th house, bringing home life into your conversations. It is a useful time to talk things through with the people you live with, sort out a household task or look back at old photos and memories.",
        "With Mercury in your 4th house, your thoughts may keep drifting home. Planning a small change to your space, or simply talking openly with family, can make everyday life feel calmer and more settled."
      ],
      "5": [
        "Mercury in your 5th house brings a playful spark to your mind. Games, creative writing and lively talks with people you enjoy may feel especially fun. It is a good time to share an idea you have been keeping to yourself.",
        "With Mercury moving through your 5th house, self-expression tends to flow. You may want to write, design, perform or simply tell a good story. Let your first drafts be rough; polish can come later."
      ],
      "6": [
        "Mercury moves through your 6th house, a handy time for sorting lists, fixing small problems and improving how your days run. A little planning now can save effort later in the season.",
        "With Mercury in your 6th house, details that usually bore you may suddenly seem worth the effort. Tidying a system at work or at home tends to lead to calmer, smoother days."
      ],
      "7": [
        "Mercury in your 7th house puts conversations with others at the centre. Talks with a partner if you have one, a close friend or someone you work with may be especially useful. Listening as much as you speak keeps things clear.",
        "With Mercury moving through your 7th house, it is a good time to agree on plans, clear up a misunderstanding or ask for someone’s honest view. Fair, simple words tend to work best now."
      ],
      "8": [
        "Mercury moves through your 8th house, drawing your mind towards deeper questions. You may want to research, investigate or understand what lies beneath the surface. It is also a good time for honest talks about shared plans.",
        "With Mercury in your 8th house, your thinking tends to turn private and thoughtful. Writing in a journal or talking with someone you trust can help you make sense of feelings that are hard to name."
      ],
      "9": [
        "Mercury in your 9th house opens your mind to new subjects and places. A course, a documentary or a long talk about big ideas may feel especially rewarding. Planning a trip, even on paper, can refresh you.",
        "With Mercury moving through your 9th house, you may want to learn for the joy of it. Questions about meaning, culture or faraway places tend to spark your curiosity. Follow the thread that interests you most."
      ],
      "10": [
        "Mercury moves through your 10th house, putting your plans and public voice in focus. It is a useful time to present an idea, update a profile or talk about your goals with someone who can help.",
        "With Mercury in your 10th house, clear communication tends to support your aims. Emails, meetings and conversations about your direction may matter more now. Keep notes, and say plainly what you can offer."
      ],
      "11": [
        "Mercury in your 11th house livens up your social world. Group chats, shared projects and conversations with friends may bring useful ideas. It is a good time to share your hopes and hear what others are planning.",
        "With Mercury moving through your 11th house, teamwork tends to run on good talk. A friend’s suggestion could spark a new plan. Reaching out to someone in your wider circle may be easier than you expect."
      ],
      "12": [
        "Mercury moves through your 12th house, turning your mind inward. You may think more than you say, and that can be useful. Quiet reading, journalling or clearing out old files can help you tidy mental clutter.",
        "With Mercury in your 12th house, your thoughts may wander towards memories and dreams. It is a good time to reflect before you speak, rest your mind and finish work that needs calm, quiet attention."
      ]
    },
    "Venus": {
      "1": [
        "Venus moves through your 1st house, adding warmth to how you come across. You may feel more at ease in your own skin and more drawn to beauty. A small treat for yourself, or a fresh style, can lift your mood.",
        "With Venus in your 1st house, charm and kindness come more naturally. People may respond warmly to your presence, even on ordinary days. It is a good time to be gentle with yourself and enjoy simple pleasures."
      ],
      "2": [
        "Venus in your 2nd house brings attention to comfort and the things you value. You may enjoy good food, a cosy space or something beautiful. Notice what brings you lasting pleasure rather than a quick lift.",
        "With Venus moving through your 2nd house, your sense of worth tends to steady. Appreciating your own skills, and the good things already in your life, can feel grounding and quietly joyful."
      ],
      "3": [
        "Venus moves through your 3rd house, softening your words and warming daily contact. Friendly messages, pleasant outings and kind conversations may come easily. It is a nice time to tell someone what you appreciate about them.",
        "With Venus in your 3rd house, everyday moments may feel sweeter: a chat with a neighbour, a short trip or a message from an old friend. Kind words tend to travel a long way now."
      ],
      "4": [
        "Venus in your 4th house brings harmony to home life. You may want to make your space prettier, cook something comforting or spend more time with people who feel like family. Peace at home tends to be easier to find.",
        "With Venus moving through your 4th house, your roots feel warmer. It is a good time to mend small rifts at home, welcome people in or simply enjoy quiet evenings in a place where you feel safe."
      ],
      "5": [
        "Venus in your 5th house softens the mood and makes room for warmth and appreciation. Creative work, time with people you enjoy and small kindnesses tend to feel natural and rewarding, even on busy days.",
        "With Venus moving through your 5th house, romance, fun and creativity may feel lighter. Whether you are dating, settled with someone or happily on your own, it is a good time to do more of what delights you."
      ],
      "6": [
        "Venus moves through your 6th house, bringing a little grace to ordinary days. Pleasant working relationships and small comforts in your routine may matter more. Making your daily space nicer can lift your mood.",
        "With Venus in your 6th house, caring for yourself can feel like a pleasure rather than a chore. Gentle movement, simple home-cooked meals and kind words with the people around you tend to support you."
      ],
      "7": [
        "Venus moves through your 7th house of close ties, adding warmth to one-to-one connections. Relationships of all kinds may feel easier. It is a good time to show appreciation, share plans and enjoy good company.",
        "With Venus in your 7th house, cooperation tends to flow. A partner if you have one, close friends or people you work with may feel especially supportive. Meeting someone halfway can feel natural now."
      ],
      "8": [
        "Venus in your 8th house deepens your feelings and your need for trust. Closeness may matter more than fun. It is a good time for heartfelt talks and for being honest about what you need from people you love.",
        "With Venus moving through your 8th house, emotional bonds can grow stronger. You may feel drawn to depth rather than small talk. Letting someone see the real you, a little at a time, can bring you closer."
      ],
      "9": [
        "Venus moves through your 9th house, making distant places and new ideas feel attractive. Travel, study or a friendship across cultures may bring joy. It is a nice time to explore art, music or food from somewhere new.",
        "With Venus in your 9th house, your heart may be drawn to adventure and meaning. A class, a trip or a conversation about life’s bigger questions can feel especially warm and inspiring."
      ],
      "10": [
        "Venus in your 10th house brings grace to your public life. People may find you easy to work with, and your efforts tend to be appreciated. It is a good time to build goodwill and let your reputation grow kindly.",
        "With Venus moving through your 10th house, charm and tact can support your aims. Friendly cooperation with the people you work alongside may go smoothly. Let good manners do quiet, useful work for you."
      ],
      "11": [
        "Venus moves through your 11th house, warming friendships and group life. Social plans, shared hobbies and kind gestures among friends may brighten the month. It is a lovely time to celebrate someone else’s good news.",
        "With Venus in your 11th house, your hopes may feel closer and friendlier. Meeting new people through shared interests can be easy and fun. Saying yes to an invitation that feels right may lead somewhere pleasant."
      ],
      "12": [
        "Venus moves through your 12th house, inviting quiet pleasures and private joy. Rest, music, art or time alone may feel especially soothing. Small, unseen kindnesses you offer tend to mean a lot to others.",
        "With Venus in your 12th house, love may feel more private and tender. It is a good time for gentle self-care, quiet evenings and letting old hurts soften. Not everything needs to be shared right away."
      ]
    },
    "Mars": {
      "1": [
        "Mars moves through your 1st house, raising your energy and drive. You may feel bold, restless or ready to start something. Channel that spark into one clear goal, and give yourself room to cool down when tempers rise.",
        "With Mars in your 1st house, you may tend to act first and think later. That courage is useful. Regular movement and a short pause before reacting can keep the fire warm rather than scorching."
      ],
      "2": [
        "Mars in your 2nd house brings energy to practical goals. You may feel driven to earn, build or protect what matters to you. Steady effort tends to work better than quick moves made in a hurry.",
        "With Mars moving through your 2nd house, your values may feel worth standing up for. It is a good time to work hard on a skill you can rely on. Pausing before quick decisions keeps things calm."
      ],
      "3": [
        "Mars moves through your 3rd house, speeding up your thoughts and words. You may feel keen to speak your mind, write or get moving. Take a breath before sending sharp replies, and enjoy the extra energy.",
        "With Mars in your 3rd house, busy days and lots of errands may fill the calendar. Courage in speaking up can help you now. Unhurried travel and patient conversations keep the pace enjoyable."
      ],
      "4": [
        "Mars in your 4th house brings energy to home life. It is a good time for a clear-out, a repair or a project at home. Tempers may run hotter in close quarters, so give each other a little space.",
        "With Mars moving through your 4th house, you may feel protective of your private world. Putting that energy into making home more comfortable tends to work better than arguing over small things."
      ],
      "5": [
        "Mars moves through your 5th house, adding fire to play, creativity and romance. Sport, dance or a bold creative project may be especially satisfying. Enjoy the challenge without needing to win every round.",
        "With Mars in your 5th house, you may feel eager to take a fun risk. Passion projects and active hobbies suit this energy well. Keep a light touch, and let play stay playful rather than competitive."
      ],
      "6": [
        "Mars in your 6th house brings drive to daily work and routines. You may get a lot done and want to fix things fast. Pace yourself, take breaks and let your body rest between busy stretches.",
        "With Mars moving through your 6th house, energy for daily tasks may feel strong at times and slower at others. That suits finishing and repairing before starting fresh. Regular movement can help you let off steam."
      ],
      "7": [
        "Mars moves through your 7th house, bringing energy to relationships and agreements. Some talks may feel more intense. Honest, calm words help, and working side by side on a shared goal can turn heat into teamwork.",
        "With Mars in your 7th house, others may push, and you may push back. That friction can be useful if you stay fair. Notice when a discussion turns into a contest, and soften your tone."
      ],
      "8": [
        "Mars in your 8th house stirs deep feelings and a wish for change. You may feel ready to tackle something you have been avoiding. Go slowly with heavy matters, and keep things fair with people close to you.",
        "With Mars moving through your 8th house, your inner drive may turn intense. It is a good time to clear out what no longer serves you. Slow breathing and physical activity can help release built-up tension."
      ],
      "9": [
        "Mars moves through your 9th house, pushing you towards adventure and big ideas. You may want to travel, study hard or argue for what you believe. Stay curious about other views as you chase your own.",
        "With Mars in your 9th house, learning and exploring tend to feel energising. A demanding course, an active trip or a new challenge can suit you. Listening well keeps lively debates friendly."
      ],
      "10": [
        "Mars in your 10th house brings drive to your goals and public life. You may feel ready to push ahead and take charge. Focus that energy on one clear aim, and be kind to people who move at a different pace.",
        "With Mars moving through your 10th house, ambition tends to run high, and hard work may be noticed. Watch for impatience with the people around you, and let your results do the talking."
      ],
      "11": [
        "Mars moves through your 11th house, energising friendships, groups and future plans. You may feel keen to lead a team effort or rally people around a cause. Share the load so everyone stays on board.",
        "With Mars in your 11th house, your hopes may feel urgent. Group projects can move fast, and small disagreements may flare up along the way. Lead with warmth, and keep the common goal in view."
      ],
      "12": [
        "Mars in your 12th house turns energy inward. You may feel less pushy and more tired at times; that is a sign to rest. Quiet work behind the scenes and gentle movement suit this stretch well.",
        "With Mars moving through your 12th house, hidden frustrations may come to the surface. Writing them down or moving your body can help release them. It is a good time to finish private projects before starting new ones."
      ]
    },
    "Jupiter": {
      "1": [
        "Jupiter in your 1st house brings a sense of growth and possibility. You may feel more hopeful, open and ready to try new things. Let that confidence carry you forward, while still listening to good advice from others.",
        "With Jupiter moving through your 1st house, it is a natural time to expand who you are. Learning, travel or simply a fresh outlook may shape this stretch. Generosity towards yourself and others tends to come back to you."
      ],
      "2": [
        "Jupiter in your 2nd house supports steady growth in what you value. It is a good time to build skills that last and to notice your own worth. Generous habits, with your time as well as your things, tend to feel rewarding.",
        "With Jupiter moving through your 2nd house, your sense of security can slowly grow. Gratitude for what you already have may open new ideas about what you want. Patient, practical steps suit this energy."
      ],
      "3": [
        "Jupiter in your 3rd house expands your everyday world. Learning, writing, short trips and conversations may bring useful openings. It is a good time to share ideas and to stay curious about the people around you.",
        "With Jupiter moving through your 3rd house, your mind tends to feel open and eager. A course, a new hobby or a helpful neighbour can add real value to your days. Saying yes to small adventures may lead somewhere good."
      ],
      "4": [
        "Jupiter in your 4th house brings warmth to home and family life. You may want more space, more comfort or more time with people who feel like home. Growth tends to start from a settled base now.",
        "With Jupiter moving through your 4th house, your roots may feel nourished. It is a good time to improve your living space, reconnect with family stories or create a home that feels truly yours."
      ],
      "5": [
        "Jupiter in your 5th house keeps a warm light on creativity, play and the things you love doing for their own sake. A hobby, a creative project or simply more time for fun can feel especially rewarding now. The joy you make room for tends to grow.",
        "With Jupiter moving through your 5th house, self-expression tends to flourish. Creative ideas, romance and playful time with friends may bring extra joy. It is a good time to follow what lights you up."
      ],
      "6": [
        "Jupiter in your 6th house favours useful skills, tidy systems and doing a task well. Your daily routine can become a quiet source of growth. Helping others, and letting them help you, tends to feel rewarding.",
        "With Jupiter moving through your 6th house, small daily habits tend to stick. It is a good time to improve how you work, whether paid or not, and to build routines that support your energy."
      ],
      "7": [
        "Jupiter in your 7th house brings warmth and growth to partnerships. Close ties, agreements and teamwork may feel more generous and hopeful. It is a good time to meet people halfway and to value those who stand by you.",
        "With Jupiter moving through your 7th house, other people may bring openings and wisdom into your life. Relationships of every kind can deepen. Staying open to another point of view tends to help you grow."
      ],
      "8": [
        "Jupiter in your 8th house supports deep change and renewal. It is a good time to let go of old fears, build trust and look honestly at what you share with others. Growth may come quietly, from the inside out.",
        "With Jupiter moving through your 8th house, you may feel drawn to life’s deeper questions. Research, reflection or an honest heart-to-heart can feel restoring. Generosity and trust tend to grow together now."
      ],
      "9": [
        "Jupiter feels strong in your 9th house of travel, study and big ideas. Your horizons may widen through learning, journeys or new ways of seeing the world. It is a good time to follow a question that excites you.",
        "With Jupiter moving through your 9th house, the wider world may call. A course, a trip or a mentor can shift how you see your life. Optimism comes easily; let it guide you towards meaningful goals."
      ],
      "10": [
        "Jupiter in your 10th house shines a light on your goals and public life. Efforts you make may be noticed and valued. It is a good time to aim a little higher, stay generous and take on responsibility you care about.",
        "With Jupiter moving through your 10th house, your path may feel more open. New roles or recognition can come through steady, honest work. Keep your aims tied to what genuinely matters to you."
      ],
      "11": [
        "Jupiter in your 11th house brings warmth to friendships and future hopes. Groups and communities may offer support and fresh ideas. It is a good time to dream a little bigger and to share those dreams with others.",
        "With Jupiter moving through your 11th house, your circle tends to grow. Friends, old and new, can open useful doors. Giving your time to a shared cause may bring you joy as well."
      ],
      "12": [
        "Jupiter in your 12th house works quietly, behind the scenes. Rest, reflection and kindness may bring more growth than busy effort. It is a good time to let go of old worries and trust a slower pace.",
        "With Jupiter moving through your 12th house, your inner life may feel rich. Dreams, quiet study or helping others without needing thanks can be deeply rewarding. Peace grows when you make time for stillness."
      ]
    },
    "Saturn": {
      "1": [
        "Saturn in your own sign asks for patience with yourself. You may feel more serious, or more aware of your limits. That is not a wall but a blueprint: small commitments you keep now tend to become the backbone of your year.",
        "With Saturn moving through your 1st house, you are quietly rebuilding how you show up in the world. Progress may feel slow, yet it tends to last. Rest well, keep routines simple and honour each small step."
      ],
      "2": [
        "Saturn in your 2nd house asks for steady habits with what you own and value. It is a good time to keep things simple, plan calmly and build security slowly. Patience here tends to bring real confidence.",
        "With Saturn moving through your 2nd house, you may think carefully about what truly matters to you. Letting go of extras and focusing on essentials can feel freeing. Slow, steady choices build lasting ground."
      ],
      "3": [
        "Saturn in your 3rd house asks you to think before you speak. Learning may take more effort than usual, yet what you study now tends to stick. Clear, careful communication can build trust over time.",
        "With Saturn moving through your 3rd house, daily tasks and conversations may feel weightier. Keeping your word in small things matters now. A patient routine for study or writing can bring solid progress."
      ],
      "4": [
        "Saturn in your 4th house brings responsibility to home and family. You may spend time fixing, sorting or supporting people close to you. Building a steady base now can give you strength for years to come.",
        "With Saturn moving through your 4th house, you may want more stability at home. Simple routines and clear roles can ease pressure on everyone. Be patient with old family patterns as they slowly shift."
      ],
      "5": [
        "Saturn in your 5th house asks you to take joy seriously. Creative work may need discipline to grow. Romance and fun can feel slower, yet more meaningful. Keep making time for play, even in small doses.",
        "With Saturn moving through your 5th house, you may feel more careful about self-expression. Practice and patience help your talents mature. Protect time for the things that make you happy, even when life is busy."
      ],
      "6": [
        "Saturn in your 6th house rewards steady routines and careful work. It is a good time to improve habits, finish tasks properly and respect your need for rest. Small, regular effort tends to build real strength.",
        "With Saturn moving through your 6th house, your daily life may ask for more structure. It suits planning, organising and pacing yourself through busy weeks. Treat your energy as something to budget kindly."
      ],
      "7": [
        "Saturn in your 7th house asks for maturity in close ties. Agreements and relationships may be tested, and that can make them stronger. Honest talk about roles, needs and expectations tends to help everyone involved.",
        "With Saturn moving through your 7th house, you may see clearly who you can rely on and who relies on you. Commitments may feel more serious. Patience and fairness build bonds that last."
      ],
      "8": [
        "Saturn in your 8th house asks you to face deeper matters with care. Shared responsibilities, trust and old fears may need attention. Working through them slowly can bring lasting strength and calm.",
        "With Saturn moving through your 8th house, change may come slowly but steadily. It is a good time to sort out shared arrangements, build trust step by step and let go of what no longer fits."
      ],
      "9": [
        "Saturn in your 9th house brings focus to study, beliefs and long-term plans. Learning may take discipline, yet it tends to run deep. Questioning old views patiently can shape a stronger personal outlook.",
        "With Saturn moving through your 9th house, big ideas ask for solid foundations. A serious course, well-planned travel or steady reading suits this energy. Wisdom grows slowly here, and it lasts."
      ],
      "10": [
        "Saturn in your 10th house puts your goals and responsibilities in focus. Hard work may feel heavy at times, yet it tends to build a lasting reputation. Set clear aims and take them one step at a time.",
        "With Saturn moving through your 10th house, you may take on more responsibility than usual. Patient effort tends to be noticed over time. Resting between pushes helps you keep going for the long haul."
      ],
      "11": [
        "Saturn in your 11th house asks you to choose friends and goals with care. Smaller, steadier circles may feel better than big crowds. Long-term hopes grow through patient planning and teamwork.",
        "With Saturn moving through your 11th house, you may see which groups truly support you. It is a good time to commit to a shared goal and build it slowly with people you trust."
      ],
      "12": [
        "Saturn in your 12th house asks for rest, reflection and quiet endings. Old habits or worries may be ready to close. Time alone, good sleep and gentle routines can help you recharge deeply.",
        "With Saturn moving through your 12th house, life may feel like a quiet stage of preparation. Finishing old business and caring for your inner life now lays the groundwork for fresh starts later."
      ]
    }
  },
  "back": {
    "Mars": [
      "{planet} is moving backward through your {house_o} house this month. Energy for {area} may feel slower or turn inward. In your {house_o} house, finishing and repairing suit this stretch better than starting something new, and a pause before reacting can help.",
      "With {planet} retrograde in your {house_o} house, old matters may come back for a second look. Revisiting a plan for {area} can be more useful now than pushing it forward. Progress in your {house_o} house may come from patience rather than speed.",
      "{planet} travels backward in your {house_o} house for now, so your drive there may come and go. Use the slower pace to review what you started earlier in {area}. When your {house_o} house brings frustration, a walk or a short break often helps more than forcing things."
    ],
    "Jupiter": [
      "{planet} moves back into your {house_o} house this month while retrograde. Themes of {area} you worked on before may return for another look. Growth here now comes more from reflection than from new beginnings, so revisit what your {house_o} house has already shown you.",
      "While {planet} is retrograde, it returns to your {house_o} house for a while. This is a chance to finish lessons around {area} that felt rushed earlier. Quiet progress is still progress, and what you learn in your {house_o} house may feel deeper than before."
    ],
    "Saturn": [
      "{planet} returns to your {house_o} house while moving backward. Duties and habits around {area} may ask for one more review. Rather than a fresh load, think of it as tidying up what your {house_o} house began, so the structure you build there feels steady.",
      "Moving backward, {planet} steps back into your {house_o} house for the rest of this stretch. Old commitments in {area} may come up again. Taking them one at a time, without blaming yourself, can turn the weight of your {house_o} house into calm, lasting progress."
    ]
  },
  "nodes": {
    "1": [
      "Rahu in your 1st house, with Ketu in your 7th, pulls your focus towards personal growth and a new sense of who you are. You may feel restless to change. Balancing your own wishes with care for close ties keeps this axis steady.",
      "With Rahu in your 1st house and Ketu opposite in your 7th, the year asks who you are becoming. Trying new things can feel exciting. Notice when you lean too hard on others’ approval, or ignore it entirely, and look for the middle ground."
    ],
    "2": [
      "Rahu in your 2nd house, with Ketu in your 8th, stirs a strong wish for security and comfort. You may want more, and quickly. Steady choices, and letting go of old fears about not having enough, help this pull stay healthy.",
      "With Rahu in your 2nd house and Ketu in your 8th, attention turns to what you value and how you speak. Your words may carry extra weight. Ketu invites you to release old worries about shared matters, one at a time."
    ],
    "3": [
      "Rahu in your 3rd house, with Ketu in your 9th, boosts courage, curiosity and communication. You may feel ready to speak up and try bold new things. Ketu asks you to question old beliefs gently, rather than dropping them overnight.",
      "With Rahu in your 3rd house and Ketu in your 9th, practical effort and everyday skills tend to bring growth. Short trips, writing or learning by doing can suit you well. Big philosophies may feel less certain for a while, and that is fine."
    ],
    "4": [
      "Rahu in your 4th house, with Ketu in your 10th, draws attention to home, roots and inner security. You may want changes at home or a new sense of belonging. Public goals may feel less urgent for a while; let them rest.",
      "With Rahu in your 4th house and Ketu in your 10th, private life asks for more energy than usual. Making your home feel settled can steady everything else. Ketu invites you to hold ambitions lightly and focus on what feels meaningful."
    ],
    "5": [
      "Rahu in your 5th house, with Ketu in your 11th, fires up creativity, romance and the wish to stand out. New hobbies can feel thrilling. Ketu may make big groups feel less appealing for now; a few close friends can be enough.",
      "With Rahu in your 5th house and Ketu in your 11th, you may crave fun and self-expression. Enjoy it, while keeping an eye on risky impulses. Some old hopes may fade quietly to make room for fresher ones."
    ],
    "6": [
      "Rahu in your 6th house, with Ketu in your 12th, is traditionally seen as a helpful placement. It supports hard work, problem-solving and handling challenges well. Ketu invites quiet time and letting go. A steady routine balances both sides.",
      "With Rahu in your 6th house and Ketu in your 12th, you may feel able to take on difficult tasks with fresh energy. Daily discipline tends to bring results. Rest and reflection matter too, so leave room for quiet evenings."
    ],
    "7": [
      "Rahu in your 7th house, with Ketu in your 1st, puts relationships and partnerships centre stage. New connections may arrive, or existing ties may change shape. Ketu asks you to stay grounded in who you are, without losing yourself in others.",
      "With Rahu in your 7th house and Ketu in your 1st, other people may shape your path more than usual. It is a time to learn through close ties. Taking quiet care of your own needs keeps the balance fair for everyone."
    ],
    "8": [
      "Rahu in your 8th house, with Ketu in your 2nd, stirs curiosity about hidden matters and deep change. Research, inner work or big personal shifts may draw you in. Ketu asks you to hold possessions and old habits a little more lightly.",
      "With Rahu in your 8th house and Ketu in your 2nd, life may feel more intense below the surface. Careful planning around shared matters helps. Simple comforts, gentle words and a steady routine keep you anchored."
    ],
    "9": [
      "Rahu in your 9th house, with Ketu in your 3rd, pulls you towards travel, higher learning and new beliefs. Distant places or unfamiliar ideas may fascinate you. Ketu makes small talk feel less important; let deeper questions guide you.",
      "With Rahu in your 9th house and Ketu in your 3rd, you may question old views and look for fresh meaning. A course or a journey can open your mind. Keep everyday communication kind, even when your thoughts feel far away."
    ],
    "10": [
      "Rahu in your 10th house, with Ketu in your 4th, turns up ambition and the wish to be seen. New goals can move fast. Ketu may make home feel unsettled at times; small, comforting routines help you stay grounded.",
      "With Rahu in your 10th house and Ketu in your 4th, your public life and goals may pull hard. Progress can come through bold steps. Keep some energy for home and rest, so success does not cost you your peace."
    ],
    "11": [
      "Rahu in your 11th house, with Ketu in your 5th, is traditionally seen as supportive. Friends, networks and long-term hopes may grow quickly. Ketu asks you to enjoy creative play for its own sake, without needing applause.",
      "With Rahu in your 11th house and Ketu in your 5th, big dreams and group efforts may feel exciting. New contacts can open doors. Old hobbies may feel less thrilling than before; let fresh joys find their way to you."
    ],
    "12": [
      "Rahu in your 12th house, with Ketu in your 6th, draws you towards rest, inner life and faraway places. Dreams and quiet study may feel rich. Ketu loosens daily routines, so keep a few simple habits to stay steady.",
      "With Rahu in your 12th house and Ketu in your 6th, you may feel pulled away from the ordinary. Travel, retreat or reflection can be meaningful now. Sleep well, and keep everyday tasks simple and clear."
    ]
  },
  "station": {
    "Mercury": {
      "retro": [
        "Mercury turns retrograde on {date} in your {house_o} house of {area}, opening about three weeks that suit rechecking and finishing rather than starting fresh.",
        "On {date}, Mercury begins its retrograde in your {house_o} house of {area}, so messages and plans there may ask for a second look."
      ],
      "direct": [
        "Mercury turns direct on {date} in your {house_o} house of {area}, and stalled plans there can start moving again at an easy pace.",
        "From {date}, Mercury moves forward again in your {house_o} house of {area}, and decisions that felt foggy may slowly clear."
      ]
    },
    "Venus": {
      "retro": [
        "Venus turns retrograde on {date} in your {house_o} house of {area}, a time to revisit what you value and who you feel close to.",
        "On {date}, Venus begins to move backwards in your {house_o} house of {area}, asking for honest reflection before new choices of the heart."
      ],
      "direct": [
        "Venus turns direct on {date} in your {house_o} house of {area}, and warmth and clarity there may gently return.",
        "From {date}, Venus moves forward in your {house_o} house of {area}, and matters of the heart may feel easier to read."
      ]
    },
    "Mars": {
      "retro": [
        "Mars turns retrograde on {date} in your {house_o} house of {area}, so energy there may slow for a while, which suits finishing and repairing.",
        "On {date}, Mars begins a retrograde in your {house_o} house of {area}, and drive there may turn inward for a while."
      ],
      "direct": [
        "Mars turns direct on {date} in your {house_o} house of {area}, and plans that stalled there may pick up speed again.",
        "From {date}, Mars moves forward again in your {house_o} house of {area}, and your efforts there may feel freer and more focused."
      ]
    },
    "Jupiter": {
      "retro": [
        "Jupiter turns retrograde on {date} in your {house_o} house of {area}, and growth there may turn inward for a few months.",
        "On {date}, Jupiter pauses and begins to move backwards in your {house_o} house of {area}, inviting a quiet review of what you have learned."
      ],
      "direct": [
        "Jupiter turns direct on {date} in your {house_o} house of {area}, and plans there that felt on hold may start to grow again.",
        "From {date}, Jupiter moves forward in your {house_o} house of {area}, and hopes in this part of life may feel lighter."
      ]
    },
    "Saturn": {
      "retro": [
        "Saturn turns retrograde on {date} in your {house_o} house of {area}, and the months ahead suit reviewing your commitments there.",
        "On {date}, Saturn begins its yearly retrograde in your {house_o} house of {area}, a time to revisit duties there and adjust them calmly."
      ],
      "direct": [
        "Saturn turns direct on {date} in your {house_o} house of {area}, and recent lessons there may settle into steady habits.",
        "From {date}, Saturn moves forward again in your {house_o} house of {area}, and your efforts there may feel more solid."
      ]
    }
  },
  "stationMore": {
    "retro": "On {date}, {planet} turns retrograde again, this time in your {house_o} house of {area}, and one more review period begins.",
    "direct": "On {date}, {planet} turns direct in your {house_o} house of {area}, and after this last review period, plans there can move again."
  },
  "stationHouse": {
    "1": {
      "retro": [
        "Notice how you come across to others now; small changes in how you present yourself can be tried quietly first.",
        "Old plans for yourself may resurface, so it helps to revisit a personal goal before announcing a new one.",
        "Give first impressions a little longer to settle, including the ones you make, and speak about yourself with patience."
      ],
      "direct": [
        "You may feel readier to present yourself afresh, and a personal plan can move ahead one clear step at a time.",
        "Confidence in your own choices can slowly return, so a new look or a new goal may feel right again.",
        "Ideas about a fresh start can now leave the drawing board, as long as you begin with small steps."
      ]
    },
    "2": {
      "retro": [
        "Look again at what you truly value, and let bigger spending choices wait until your head feels clear.",
        "Words at the family table may need extra care, and a kind second sentence can soften a hasty first one.",
        "It suits reviewing old habits around earning and saving rather than starting new ones, one small list at a time."
      ],
      "direct": [
        "Choices about what you value may feel clearer, and practical plans around your resources can move forward calmly.",
        "Words at home and with family may flow more easily, and what felt tangled may be simple to say now.",
        "A plan for steady habits around earning and saving can now be put into practice, gently and regularly."
      ]
    },
    "3": {
      "retro": [
        "Re-read messages before you send them, and let conversations with siblings or neighbours take the time they need.",
        "Short trips and everyday errands may need a little extra time, so a spare half hour in the plan helps.",
        "Notes, studies and half-written ideas are worth picking up again; revising them now can make them clearer than before."
      ],
      "direct": [
        "Conversations and messages may flow more smoothly again, and it is a good time to say what you have been rehearsing.",
        "Short trips, study and everyday errands may run more easily, so plans that waited can be picked up again.",
        "Ideas you revised in recent weeks can now be written down, shared or tried out with more confidence."
      ]
    },
    "4": {
      "retro": [
        "Home matters may circle back, such as a repair or an old family talk, and calm listening helps more than quick fixes.",
        "It is a good season to sort old things at home and revisit memories, rather than start a big move.",
        "Family plans may need a second conversation, so keep arrangements flexible and check dates with everyone."
      ],
      "direct": [
        "Plans for home and family may move forward again, and a talk that kept circling may find its answer.",
        "A home project that was on hold can restart, with the lessons of recent weeks kept in mind.",
        "Home may feel calmer and more settled now, and small improvements there can begin without hurry."
      ]
    },
    "5": {
      "retro": [
        "An old hobby or an unfinished creative project may call you back, and returning to it can feel surprisingly warm.",
        "Playful plans and outings may shift at short notice; keep them light and let joy come in its own time.",
        "With children or young people around you, patient listening now may matter more than quick answers."
      ],
      "direct": [
        "Creative work and playful plans may pick up again, and joy may feel easier to share.",
        "A hobby or project you returned to can now grow, and showing it to others may feel natural.",
        "Outings and fun with loved ones may be easier to arrange, with fewer last-minute changes."
      ]
    },
    "6": {
      "retro": [
        "Daily routines may wobble a little, so rebuild them gently and double-check schedules, lists and small tasks.",
        "Work tasks left half done are worth finishing now, and a tidy desk or inbox can ease the whole week.",
        "Instructions at work may need repeating or clarifying; asking one extra question can save a lot of redoing."
      ],
      "direct": [
        "Daily routines may settle into a better rhythm, and a revised schedule can now become a steady habit.",
        "Tasks at work may move more smoothly, and instructions that were unclear may now make sense.",
        "It is a good time to put a fresh, simpler routine in place, building it up over a few weeks."
      ]
    },
    "7": {
      "retro": [
        "Talks with a partner or a close friend may need extra patience, so listen twice before you reply.",
        "Agreements and shared plans are worth reading again, and it helps to clarify who does what before moving on.",
        "Someone from the past may get in touch, and an honest, unhurried talk can bring a kind of closure."
      ],
      "direct": [
        "Talks with a partner or a close friend may feel clearer now, and shared plans can move ahead together.",
        "Agreements that were on hold may move forward, and understanding each other can feel easier again.",
        "After a season of reflection, a relationship may feel ready for a kind, honest next step."
      ]
    },
    "8": {
      "retro": [
        "Shared matters such as joint plans or paperwork may need a careful second look before anything is settled.",
        "Deep feelings may resurface for review; writing them down or talking quietly with someone you trust can help.",
        "It suits letting go of what no longer serves you, slowly and without forcing any change."
      ],
      "direct": [
        "Shared plans and paperwork may move forward again, and delayed decisions can now be settled calmly.",
        "Inner changes that began quietly may feel clearer, and you may know what to keep and what to release.",
        "Trust in a close bond may deepen as things move again, especially when you talk openly."
      ]
    },
    "9": {
      "retro": [
        "Travel plans and bookings are worth checking twice, and flexible timing makes any trip feel easier.",
        "A course or a big idea you set aside may ask for a fresh look, and revising it can deepen your understanding.",
        "Beliefs and long-term plans may be ready for honest review; questions asked now can lead to wiser choices later."
      ],
      "direct": [
        "Travel plans and studies may move forward more easily, and a postponed trip or course can be booked again.",
        "A bigger picture may come into focus, and your long-term direction may feel clearer than before.",
        "Learning may feel lively again, and teachers, books or guides can point the way forward."
      ]
    },
    "10": {
      "retro": [
        "Public goals may need rethinking before you push ahead, and drafts are worth polishing before you share them.",
        "Plans with seniors or in your working life may be delayed or revised, so keep communication clear and patient.",
        "It is a good time to review your direction and finish earlier efforts before announcing something new."
      ],
      "direct": [
        "Goals at work and in public life may move forward again, and a well-prepared plan can now be shared.",
        "Projects that stalled in your wider world may pick up pace, so build on what you reviewed recently.",
        "Your sense of direction may sharpen, and it is a good time to take a visible, steady step."
      ]
    },
    "11": {
      "retro": [
        "Group plans and messages among friends may shift, so confirm details and let small mix-ups pass lightly.",
        "An old friend or contact may reappear, and reconnecting can be more rewarding than chasing new circles.",
        "Hopes for the future are worth revisiting; adjusting a wish now can make it more truly your own."
      ],
      "direct": [
        "Group plans and friendships may flow more easily, and messages in your circles may get quicker replies.",
        "Hopes you revisited can now be turned into small plans, together with friends who support them.",
        "New contacts and networks may feel easier to reach, and shared goals can move forward."
      ]
    },
    "12": {
      "retro": [
        "Rest, sleep and quiet time may ask for more room, and slowing down can help your thoughts settle.",
        "Old memories or dreams may surface, and journaling or quiet reflection can turn them into gentle insight.",
        "It suits finishing things behind the scenes rather than starting new ones, and keeping plans simple."
      ],
      "direct": [
        "Quiet insights from recent weeks can now guide your choices, and rest may feel more restoring.",
        "Plans made behind the scenes may be ready to move, gently and in their own time.",
        "Inner life may feel calmer and clearer, and a simple daily pause can help you keep that peace."
      ]
    }
  },
  "eclipse": {
    "solar": {
      "1": "The {kind} solar eclipse on {date} falls in your 1st house. It may stir a wish to reinvent yourself. Let new ideas settle for a few weeks before you make big changes.",
      "2": "The {kind} solar eclipse on {date} lands in your 2nd house of values and resources. It can highlight what you truly need. Notice new priorities, and give them time before acting.",
      "3": "The {kind} solar eclipse on {date} touches your 3rd house of communication. A new way of thinking or speaking may begin. Fresh ideas are worth writing down and testing slowly.",
      "4": "The {kind} solar eclipse on {date} falls in your 4th house of home and roots. Changes at home or in family life may come into view. Move gently, and let things unfold.",
      "5": "The {kind} solar eclipse on {date} falls in your 5th house. Eclipses often shift attention quickly; notice what you feel drawn to create or let go of, and give it time before acting.",
      "6": "The {kind} solar eclipse on {date} lands in your 6th house of daily life. A routine may be ready for a reset. Small, sensible changes tend to work better than a sudden overhaul.",
      "7": "The {kind} solar eclipse on {date} falls in your 7th house of partnerships. A relationship or agreement may enter a new chapter. Honest, unhurried talks help you find the next step together.",
      "8": "The {kind} solar eclipse on {date} touches your 8th house of deep change. Something may be ready to end so that something new can grow. Be patient with strong feelings.",
      "9": "The {kind} solar eclipse on {date} falls in your 9th house of travel and learning. A new path of study or a fresh outlook may call to you. Explore it with curiosity, not hurry.",
      "10": "The {kind} solar eclipse on {date} lands in your 10th house of goals and public life. A new direction may appear. Think it through carefully before announcing big changes.",
      "11": "The {kind} solar eclipse on {date} falls in your 11th house of friends and hopes. New circles or goals may begin to form. Notice who and what feels right for your future.",
      "12": "The {kind} solar eclipse on {date} falls in your 12th house of rest and inner life. It is a time to close old chapters quietly and let new hopes take shape in private."
    },
    "lunar": {
      "1": "The {kind} lunar eclipse on {date} falls in your 1st house. Feelings about yourself may run high. It is a good moment to release a habit or self-image you have outgrown.",
      "2": "The {kind} lunar eclipse on {date} lights your 2nd house. It can show what you no longer need to hold on to. Letting go of extra clutter may feel surprisingly light.",
      "3": "The {kind} lunar eclipse on {date} touches your 3rd house of communication. A conversation may bring something into the open. Speak kindly, and listen for what is left unsaid.",
      "4": "The {kind} lunar eclipse on {date} falls in your 4th house of home. Emotions around family or your living space may surface. Quiet care and patience help everyone settle.",
      "5": "The {kind} lunar eclipse on {date} lights your 5th house of creativity and joy. A project or hobby may reach a natural turning point. Celebrate what it has given you.",
      "6": "The {kind} lunar eclipse on {date} falls in your 6th house of routines. It may show which habits drain you. Release one, and notice how much lighter your days can feel.",
      "7": "The {kind} lunar eclipse on {date} touches your 7th house of close ties. Feelings in a relationship may come to the surface. Calm, honest sharing tends to bring you closer.",
      "8": "The {kind} lunar eclipse on {date} falls in your 8th house. Old fears or shared matters may be ready for closure. Be gentle with yourself as you let something go.",
      "9": "The {kind} lunar eclipse on {date} lights your 9th house of beliefs and big ideas. A view you have held may shift. It is a good time to stay open and keep learning.",
      "10": "The {kind} lunar eclipse on {date} falls in your 10th house of goals. A role or aim may reach a natural close. Notice what you feel ready to set down, and what you want to build next.",
      "11": "The {kind} lunar eclipse on {date} touches your 11th house of friendships and hopes. It can show which connections and goals still feel like yours.",
      "12": "The {kind} lunar eclipse on {date} falls in your 12th house of rest. Quiet feelings may rise to the surface. Rest, reflection and kindness to yourself help them pass."
    }
  },
  "eclipseMore": {
    "solar": "On {date}, another {kind} solar eclipse falls in your {house_o} house, carrying on a theme an earlier eclipse there began this year. A new start in {area} can grow slowly, so give it time.",
    "lunar": "On {date}, a second {kind} lunar eclipse falls in your {house_o} house, echoing an earlier one there this year. Feelings around {area} may come up again. Let them settle, and notice what is ready to close."
  },
  "faq": {
    "western": [
      [
        "How will {year} be for {sign}?",
        "For {sign}, {year} is shaped mainly by Saturn in your {saturn_o} house of {saturn_area} and by Jupiter, which spends longest in your {jupiter_o} house of {jupiter_area}. Read it as a year of steady growth in those areas. The months below show when things tend to flow and when to slow down."
      ],
      [
        "What are the best months for {sign} in {year}?",
        "The smoothest months for {sign} in {year} look like {best}. In these stretches, more planets sit in supportive houses for your sign. They are good times to start things, reach out and enjoy some momentum, while staying realistic."
      ],
      [
        "Which months should {sign} take more slowly in {year}?",
        "{pace} ask for the most care in your year. These are not bad months. They simply carry more demanding transits, so extra rest, patience and clear plans can help you move through them calmly."
      ],
      [
        "When is Mercury retrograde for {sign} in {year}?",
        "Mercury’s retrograde windows in {year} are {mercury}. During these stretches, it helps to double-check messages, travel plans and agreements, and to review or finish work rather than rush new starts. The month sections show which of your houses each one touches."
      ],
      [
        "Should {sign} read the Western or the Vedic forecast?",
        "This page uses the Western, tropical zodiac and your Sun sign. The Vedic rashifal uses the sidereal zodiac, so your rashi is often the sign before {sign}, and its best months can differ. Many people enjoy reading both and seeing where they agree."
      ]
    ],
    "vedic": [
      [
        "How will {year} be for {sign} rashi?",
        "For {sign}, {year} is shaped by three slow movers: Jupiter, longest in your {jupiter_o} house of {jupiter_area}; Saturn, longest in your {saturn_o} house of {saturn_area}; and Rahu, all year in your {rahu_o} house of {rahu_area}. The month-by-month section shows how these themes rise and settle through the year."
      ],
      [
        "Which are the best months for {sign} in {year}?",
        "The smoothest months for {sign} in {year} look like {best}. More grahas sit in houses that classical gochar counts as supportive then, so these are good times to begin, connect and make steady progress."
      ],
      [
        "Which months should {sign} take more gently in {year}?",
        "{pace} ask for extra care in your year. They are not bad months; more grahas simply sit in demanding houses then. Slower plans, good rest and patient conversations can help you move through them well."
      ],
      [
        "When is Mercury retrograde for {sign} in {year}?",
        "Mercury’s retrograde windows in {year} are {mercury}. These stretches suit review, revision and finishing work. Leave extra time for messages, travel and agreements, and check the month sections for the house each one touches."
      ],
      [
        "Should {sign} be read from the Moon sign or the Sun sign?",
        "Vedic rashifal is traditionally read from the Moon sign. If {sign} is your Moon sign, this page fits you best. If you found {sign} from your date of birth, it is your sidereal Sun sign, and reading your Moon sign page too gives a fuller picture."
      ]
    ]
  },
  "fact": {
    "inHouse": "{planet} in your {house_o} house ({area})",
    "ingress": "{date}: {planet} enters {sign}, your {house_o} house",
    "ingressBack": "{date}: {planet}, moving backwards, returns to {sign}, your {house_o} house",
    "nodesIngress": "{date}: Rahu enters {sign}, your {house_o} house, with Ketu opposite",
    "retro": "{date}: {planet} turns retrograde in your {house_o} house",
    "direct": "{date}: {planet} turns direct in your {house_o} house",
    "retroWindow": "{planet} retrograde: {from} – {to}",
    "eclipseSolar": "{date}: {kind} solar eclipse in your {house_o} house",
    "eclipseLunar": "{date}: {kind} lunar eclipse in your {house_o} house",
    "sunShift": "{date}: the Sun moves into your {house_o} house ({area})",
    "skyIngress": "{date}: {planet} enters {sign}",
    "skyIngressBack": "{date}: {planet} moves back into {sign} (retrograde)",
    "skyNodes": "All year: Rahu in {sign}, Ketu in {ketu}",
    "skyStation": {
      "retro": "{date}: {planet} turns retrograde in {sign}",
      "direct": "{date}: {planet} turns direct in {sign}"
    },
    "skyEclipse": {
      "solar": "{date}: {kind} solar eclipse in {sign}",
      "lunar": "{date}: {kind} lunar eclipse in {sign}"
    }
  },
  "ui": {
    "crumbHub": {
      "western": "Horoscope {year}",
      "vedic": "Rashifal {year}"
    },
    "crumbSign": {
      "western": "{sign} {year}",
      "vedic": "{sign} {year}"
    },
    "hubEyebrow": {
      "western": "Yearly horoscope",
      "vedic": "Vedic yearly rashifal"
    },
    "hubH1": {
      "western": "Your Horoscope {year}, Month by Month",
      "vedic": "Rashifal {year}: Your Vedic Year, Month by Month"
    },
    "hubLead": {
      "western": "Enter your date of birth to find your sign and see how {year} may unfold: a short summary first, then every month in detail.",
      "vedic": "Enter your date of birth for your sidereal sign, or pick your Moon sign below, and see how {year} may unfold month by month."
    },
    "resultEyebrow": "Your {year} at a glance",
    "readFull": "Read the full {sign} {year} forecast →",
    "otherSystem": "Switch to the {system} view of {year} →",
    "gridTitle": {
      "western": "All 12 signs in {year}",
      "vedic": "All 12 rashis in {year}"
    },
    "gridLead": "Know your sign already? Pick it below for the year in one line, your best months and the shape of your year.",
    "skyTitle": "The {year} sky for everyone",
    "best": "Best months",
    "pace": "Pace yourself",
    "energy": "Energy through the year",
    "energyHint": "Each bar compares a month with the rest of your own year. A shorter bar asks for more care, not less hope.",
    "tone": {
      "ease": "Ease",
      "steady": "Steady",
      "focus": "Focus"
    },
    "toneHint": {
      "ease": "One of the smoother stretches of your year",
      "steady": "A balanced month with room for steady progress",
      "focus": "A month that asks for more care than most"
    },
    "signEyebrow": {
      "western": "{year} yearly horoscope",
      "vedic": "Vedic rashifal {year}"
    },
    "signH1": {
      "western": "{sign} Horoscope {year}",
      "vedic": "{sign} Rashifal {year}"
    },
    "glance": "Your {year} at a glance",
    "themes": "Key themes of your year",
    "themeLove": "Love and relationships",
    "themeWork": "Work and money habits",
    "themeWellbeing": "Wellbeing and routines",
    "yearSky": "Your {year} sky: the slow planets",
    "months": "{sign} {year}, month by month",
    "monthHeading": "{month} {year}: {title}",
    "inTheSky": "In the sky",
    "leanInto": "Lean into",
    "goGently": "Go gently with",
    "jump": "Jump to a month",
    "keyDates": "Key dates of {year}",
    "keyDatesLead": "The turning points of your year, with the house each one touches. All dates are in India time.",
    "skyLink": "Read more",
    "faq": "Questions people ask",
    "switchTo": {
      "western": "Read the Western {sign} horoscope for {year} →",
      "vedic": "Read the Vedic {sign} rashifal for {year} →"
    },
    "moonSignNote": "Vedic rashifal is traditionally read from your Moon sign. If you found {sign} from your date of birth, it is your sidereal Sun sign. Your Moon sign, found with your birth time and place, is worth reading too.",
    "moonSignLink": "Find your Moon sign",
    "wheelSidereal": "Sidereal zodiac (Lahiri)",
    "resultReady": "{sign}: your {year} at a glance is ready below",
    "pickSign": "Or pick your sign",
    "energyValue": "{n} of 5",
    "method": {
      "western": "How this is made: we computed the real {year} movements of the Sun, Mercury, Venus, Mars, Jupiter and Saturn in the tropical zodiac and read them by whole-sign houses from your sign. Energy levels compare each month with the rest of your own year. Dates are in India time.",
      "vedic": "How this is made: we computed the real {year} movements of the grahas, with Rahu and Ketu as mean nodes, in the sidereal zodiac with the Lahiri ayanamsa, and read them by whole-sign houses from your rashi. Dates are in India time and may differ by a day from some printed panchangs."
    },
    "disclaimer": "This forecast describes tendencies, not fixed outcomes. It is meant for reflection and enjoyment, and it is not medical, legal or financial advice. Your own choices shape your year.",
    "ctaTitle": "Keep your {sign} {year} close",
    "ctaLead": "Save your sign, add the app to your home screen and get a gentle morning note, with a line about your month ahead on the 1st.",
    "ctaLeadVedic": "Add the app to your home screen so your {sign} {year} page is one tap away, even on a weak connection.",
    "ctaVedicNote": "Saved signs and morning notes use your Western sun sign, which is often different from your rashi. Find yours with the Western calculator to set them up.",
    "ctaVedicLink": "Western {year} calculator",
    "ctaSave": "Remember {sign} as my sign",
    "ctaSaved": "{sign} is saved as your sign",
    "ctaInstall": "Install the app",
    "ctaInstallHint": "Open your forecast in one tap from your home screen. It is free, and pages you have visited work offline.",
    "ctaSignIn": "Sign in with Google",
    "ctaSignInHint": "Sync your profiles, family and plans across devices. Your saved sign stays on this device for now.",
    "ctaRemind": "Morning reminder for {sign}",
    "ctaRemindHint": "A short note each morning for {sign}, and on the 1st, a line about the month ahead. Turn it off any time.",
    "eclipseKind": {
      "total": "total",
      "annular": "annular",
      "partial": "partial",
      "hybrid": "hybrid",
      "penumbral": "penumbral"
    },
    "listAnd": "and",
    "updated": "Written for {year} from the computed sky",
    "draft": "Draft: the texts for this page are still being written, so some parts may be missing."
  }
}
