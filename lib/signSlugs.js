// The twelve sign slugs (/signs/<slug>), in zodiac order. Kept apart from
// lib/zodiacData.js so the middleware can check a slug without bundling the sign
// content. lib/zodiacData.js checks that its `base` lists exactly these.
export const SIGN_SLUGS = ['aries', 'taurus', 'gemini', 'cancer', 'leo', 'virgo', 'libra', 'scorpio', 'sagittarius', 'capricorn', 'aquarius', 'pisces']
