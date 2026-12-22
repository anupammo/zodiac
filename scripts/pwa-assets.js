// Generates the iOS launch (splash) images and the 96px shortcut icons from the
// existing artwork. Run after changing the app icon:  node scripts/pwa-assets.js
// Output: public/splash/*.png (not precached, see publicExcludes in next.config.js)
//         public/icons/sc-*-96.png (a few hundred bytes each)
const fs = require('fs')
const path = require('path')
const sharp = require('sharp')

const ROOT = path.join(__dirname, '..')
const BG = '#0d0221'
const LOGO = path.join(ROOT, 'public/icons/icon-512.png')
const FA = path.join(ROOT, 'node_modules/@fortawesome/fontawesome-free/svgs/solid')

// Portrait launch images, CSS size × pixel ratio. Keep in sync with lib/pwa/splash.js.
const { SPLASH } = require('../lib/pwa/splash.js')

async function splash() {
  const dir = path.join(ROOT, 'public/splash')
  fs.mkdirSync(dir, { recursive: true })
  for (const { w, h, r } of SPLASH) {
    const W = w * r, H = h * r
    // The logo at 128 CSS px, a touch above centre like the system launch screens.
    const size = Math.round(128 * r)
    const logo = await sharp(LOGO).resize(size, size).toBuffer()
    const file = path.join(dir, `splash-${W}x${H}.png`)
    await sharp({ create: { width: W, height: H, channels: 3, background: BG } })
      .composite([{ input: logo, left: Math.round((W - size) / 2), top: Math.round(H * 0.45 - size / 2) }])
      .png({ compressionLevel: 9, palette: true, colours: 64 })
      .toFile(file)
    console.log(path.relative(ROOT, file), fs.statSync(file).size)
  }
}

// One glyph per shortcut, coloured like the app icon, inside the 66% safe zone
// Android uses when it masks shortcut icons to a circle.
const SHORTCUTS = [
  { name: 'today', glyph: 'sun', color: '#ffd32a' },
  { name: 'horoscope', glyph: 'star', color: '#d4af37' },
  { name: 'compat', glyph: 'heart', color: '#f0145a' },
]

async function shortcuts() {
  for (const { name, glyph, color } of SHORTCUTS) {
    const svg = fs.readFileSync(path.join(FA, `${glyph}.svg`), 'utf8')
    const vb = svg.match(/viewBox="([^"]+)"/)[1].split(/\s+/).map(Number)
    const inner = svg.replace(/^[\s\S]*?<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '').replace(/<!--[\s\S]*?-->/g, '')
    const S = 96, box = 44
    const scale = box / Math.max(vb[2], vb[3])
    const tx = (S - vb[2] * scale) / 2, ty = (S - vb[3] * scale) / 2
    const out = `<svg xmlns="http://www.w3.org/2000/svg" width="${S}" height="${S}" viewBox="0 0 ${S} ${S}">
      <rect width="${S}" height="${S}" fill="${BG}"/>
      <g transform="translate(${tx} ${ty}) scale(${scale})" fill="${color}">${inner}</g></svg>`
    const file = path.join(ROOT, `public/icons/sc-${name}-96.png`)
    await sharp(Buffer.from(out)).png({ compressionLevel: 9, palette: true, colours: 32 }).toFile(file)
    console.log(path.relative(ROOT, file), fs.statSync(file).size)
  }
}

splash().then(shortcuts).catch((e) => { console.error(e); process.exit(1) })
