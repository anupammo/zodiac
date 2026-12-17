// Sign and element identity drawn with the app's own artwork and icons, so they look
// the same on every phone (platform emoji differ between Android and iOS).
// No hooks: safe in server and client components.

/** The sign's artwork. Decorative by default: the sign name is always printed next to it. */
export default function SignGlyph({ sign, size = 48, className = '', style, alt = '' }) {
  if (!sign?.image) return null
  return (
    <img
      src={sign.image}
      width={size}
      height={size}
      alt={alt}
      decoding="async"
      loading="lazy"
      className={`sign-glyph ${className}`.trim()}
      style={style}
    />
  )
}

// Full class names (not built from parts) so the purged Font Awesome sheet keeps them.
const ELEMENT_ICONS = {
  Fire: 'fas fa-fire',
  Earth: 'fas fa-mountain',
  Air: 'fas fa-wind',
  Water: 'fas fa-droplet',
}

/** Font Awesome glyph for an element (Fire, Earth, Air, Water). Decorative. */
export function ElementIcon({ element, className = '', style }) {
  const icon = ELEMENT_ICONS[element]
  if (!icon) return null
  return <i className={`${icon} ${className}`.trim()} style={style} aria-hidden="true" />
}
