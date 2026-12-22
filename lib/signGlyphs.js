// The twelve sign glyphs as 20x20 stroke paths centred on 0,0, Aries first, so
// they look the same on every device (no font or colour emoji involved).
// Same drawings as the hero wheel (components/ZodiacWheel.js keeps its own copy
// for now).
// TODO: once the hero wheel job lands on v2, have components/ZodiacWheel.js import
// SIGN_GLYPHS from here and delete its copy, so the glyph paths have a single source.
export const SIGN_GLYPHS = [
  'M-8.5-1.5C-10-5-8-9-5-9C-1.5-9 0-6 0-2.5V9M8.5-1.5C10-5 8-9 5-9C1.5-9 0-6 0-2.5',
  'M-8.5-9C-8-4.5-4.5-2 0-2S8-4.5 8.5-9M5.5 3.5A5.5 5.5 0 1 1-5.5 3.5A5.5 5.5 0 1 1 5.5 3.5',
  'M-8-8.5C-3-6.5 3-6.5 8-8.5M-8 8.5C-3 6.5 3 6.5 8 8.5M-3.5-7.2V7.2M3.5-7.2V7.2',
  'M-2-3.5A2.8 2.8 0 1 1-7.6-3.5A2.8 2.8 0 1 1-2-3.5M-4.8-6.3C0-9 6.5-7.5 9-3M2 3.5A2.8 2.8 0 1 1 7.6 3.5A2.8 2.8 0 1 1 2 3.5M4.8 6.3C0 9-6.5 7.5-9 3',
  'M-2.2 4A3.3 3.3 0 1 1-8.8 4A3.3 3.3 0 1 1-2.2 4M-2.2 4C-2.2-1-5-4-2.5-7.5C0-10.5 6-9.5 5.5-4.5C5.2-1.5 2.5 1.5 2.8 5C3 8 6 9 8.5 7',
  'M-9-6C-7.5-7.5-6.5-6.5-6.5-5V7M-6.5-3.5C-6.5-8-1.5-8-1.5-3.5V7M-1.5-3.5C-1.5-8 3.5-8 3.5-3.5V5.5C3.5 8.5 6 9.5 8 8M3.5 2C5-1 9-.5 8.5 3C8 6 4.5 8 1 9',
  'M-9 7H9M-9 2.5H-4C-6.5 0-6-7.5 0-7.5S6.5 0 4 2.5H9',
  'M-9.5-6C-8-7.5-7-6.5-7-5V6.5M-7-3.5C-7-8-2.5-8-2.5-3.5V6.5M-2.5-3.5C-2.5-8 2-8 2-3.5V4.5C2 7.5 4 8.5 7.5 7M5 4.5L8 7 5 9.5',
  'M-8 8L8-8M1.5-8H8V-1.5M-5.5-2.5L2.5 5.5',
  'M-9.5-7C-7.5-7.5-6-6-6-4V4M-6-3C-6-8.5.5-8.5.5-3V5C.5 8.5 3 9.5 5.5 8.5C8.5 7 8.5 2.5 5.5 1.5C3 1 1 3 .5 5C0 7.5-1.5 9.5-4 9.5',
  'M-9-2L-5.5-5.5-2-2 1.5-5.5 5-2 8.5-5.5M-9 5L-5.5 1.5-2 5 1.5 1.5 5 5 8.5 1.5',
  'M-7-9C-2-5.5-2 5.5-7 9M7-9C2-5.5 2 5.5 7 9M-5 0H5',
]
