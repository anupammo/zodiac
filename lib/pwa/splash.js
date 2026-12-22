// iOS launch (splash) images: portrait CSS width × height × pixel ratio.
// iOS shows a white screen at launch unless one of these matches the device
// exactly. Images are made by scripts/pwa-assets.js and are not precached.
const SPLASH = [
  { w: 440, h: 956, r: 3 }, // iPhone 16 Pro Max
  { w: 402, h: 874, r: 3 }, // iPhone 16 Pro
  { w: 430, h: 932, r: 3 }, // iPhone 14 Pro Max – 16 Plus
  { w: 393, h: 852, r: 3 }, // iPhone 14 Pro – 16
  { w: 428, h: 926, r: 3 }, // iPhone 12/13 Pro Max, 14 Plus
  { w: 390, h: 844, r: 3 }, // iPhone 12 – 14
  { w: 375, h: 812, r: 3 }, // iPhone X/XS/11 Pro, 12/13 mini
  { w: 414, h: 896, r: 3 }, // iPhone XS Max, 11 Pro Max
  { w: 414, h: 896, r: 2 }, // iPhone XR, 11
  { w: 375, h: 667, r: 2 }, // iPhone SE 2/3, 6–8
  { w: 820, h: 1180, r: 2 }, // iPad Air, iPad 10th gen
  { w: 834, h: 1194, r: 2 }, // iPad Pro 11"
  { w: 1024, h: 1366, r: 2 }, // iPad Pro 12.9"
  { w: 810, h: 1080, r: 2 }, // iPad 9th gen
]

/** <link rel="apple-touch-startup-image"> entries for Next metadata (appleWebApp.startupImage). */
function startupImages() {
  return SPLASH.map(({ w, h, r }) => ({
    url: `/splash/splash-${w * r}x${h * r}.png`,
    media: `(device-width: ${w}px) and (device-height: ${h}px) and (-webkit-device-pixel-ratio: ${r}) and (orientation: portrait)`,
  }))
}

module.exports = { SPLASH, startupImages }
