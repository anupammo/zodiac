// Shared geometry for the hero zodiac wheel (components/ZodiacWheel.js and
// components/WheelSky.js): a 480x480 viewBox centred at C.
export const C = 240
export const R = { rim: 229, band1: 214, glyph: 188, band0: 162, sun: 146, moon: 125, core: 104 }
export const RAD = Math.PI / 180
export const n360 = (x) => ((x % 360) + 360) % 360
export const f = (x) => Math.round(x * 100) / 100

// Ecliptic longitude -> point. 0 deg (Aries) at 9 o'clock, increasing counter-clockwise.
export const pt = (lon, r) => [f(C - r * Math.cos(lon * RAD)), f(C + r * Math.sin(lon * RAD))]
