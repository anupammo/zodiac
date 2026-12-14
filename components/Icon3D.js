import { useId } from 'react'

// Original 3D-style vector icons: a glossy tile (lit from the top-left), a
// glass highlight, and a raised glyph with its own gradient and soft shadow.
// Pure SVG, so they are crisp at any size and weigh almost nothing.

const PALETTE = {
  water:   ['#7dd3fc', '#0284c7'],
  steps:   ['#fdba74', '#ea580c'],
  run:     ['#86efac', '#16a34a'],
  sleep:   ['#a5b4fc', '#4338ca'],
  apple:   ['#fca5a5', '#dc2626'],
  lotus:   ['#f9a8d4', '#db2777'],
  stretch: ['#5eead4', '#0d9488'],
  screen:  ['#cbd5e1', '#475569'],
  star:    ['#fde68a', '#d97706'],
  spark:   ['#d8b4fe', '#7c3aed'],
  flame:   ['#fdba74', '#dc2626'],
  trophy:  ['#fde68a', '#b45309'],
  sun:     ['#fde047', '#f59e0b'],
  family:  ['#c4b5fd', '#6d28d9'],
  medal:   ['#e2e8f0', '#64748b'],
  crown:   ['#fde68a', '#ca8a04'],
  rocket:  ['#a5b4fc', '#7c3aed'],
  bell:    ['#fcd34d', '#d97706'],
  heart:   ['#fda4af', '#e11d48'],
  calendar:['#93c5fd', '#2563eb'],
  freeze:  ['#e0f2fe', '#38bdf8'],
  moon:    ['#e0e7ff', '#6366f1'],
  palette: ['#fbcfe8', '#c026d3'],
  gem:     ['#a5f3fc', '#0891b2'],
  planet:  ['#fed7aa', '#c2410c'],
  om:      ['#fdba74', '#c2410c'],
  scroll:  ['#fef3c7', '#b45309'],
  eye:     ['#bbf7d0', '#15803d'],
  numbers: ['#ddd6fe', '#6d28d9'],
}

// Glyphs on a 64×64 grid, centred in the tile.
const GLYPHS = {
  water: <path d="M32 12c0 0-14 17-14 27a14 14 0 0 0 28 0c0-10-14-27-14-27z" />,
  steps: (
    <g>
      <ellipse cx="24" cy="38" rx="6.5" ry="10" transform="rotate(-12 24 38)" />
      <circle cx="19" cy="23" r="2.6" /><circle cx="24.5" cy="21.5" r="2.4" /><circle cx="29" cy="23.5" r="2.1" />
      <ellipse cx="41" cy="30" rx="6.5" ry="10" transform="rotate(12 41 30)" />
      <circle cx="35.5" cy="15" r="2.1" /><circle cx="40" cy="13.5" r="2.4" /><circle cx="45.5" cy="15" r="2.6" />
    </g>
  ),
  run: (
    <g>
      <circle cx="38" cy="15" r="5" />
      <path d="M26 24l10-3 6 6 7 2-1.5 4.5-9-2.5-3-3-3 8 7 6v12h-5v-9.5l-7-5.5-4 9H17l6-14 1-7-4 3-3.5-3.5z" />
    </g>
  ),
  sleep: (
    <g>
      <path d="M38 14a18 18 0 1 0 12 30 15 15 0 0 1-12-30z" />
      <path d="M42 16h8l-8 9h8" fill="none" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" className="i3d-stroke" />
    </g>
  ),
  apple: (
    <g>
      <path d="M32 22c-4-3-15-3-16 9-1 11 6 21 11 21 3 0 3-1.5 5-1.5S34 52 37 52c5 0 12-10 11-21-1-12-12-12-16-9z" />
      <path d="M33 21c0-5 3-9 8-9-0.5 5-3.5 8.5-8 9z" />
    </g>
  ),
  lotus: (
    <g>
      <path d="M32 14c5 6 7 13 0 26-7-13-5-20 0-26z" />
      <path d="M17 24c7 1 13 6 14 17-10-2-15-8-14-17z" /><path d="M47 24c-7 1-13 6-14 17 10-2 15-8 14-17z" />
      <path d="M12 38c8-2 15 1 19 7-9 3-16 1-19-7z" /><path d="M52 38c-8-2-15 1-19 7 9 3 16 1 19-7z" />
    </g>
  ),
  stretch: (
    <g>
      <circle cx="32" cy="16" r="5" />
      <path d="M18 9l3-1.5 9 13h4l9-13 3 1.5-9 15v9l5 18h-5l-4-14-4 14h-5l5-18v-9z" />
    </g>
  ),
  screen: (
    <g>
      <rect x="22" y="11" width="20" height="40" rx="4" />
      <path d="M14 50L50 14" fill="none" strokeWidth="5" strokeLinecap="round" className="i3d-stroke-dark" />
    </g>
  ),
  star: <path d="M32 11l6.2 13.3 14.5 1.7-10.7 9.9 2.9 14.4L32 43.1l-12.9 7.2 2.9-14.4-10.7-9.9 14.5-1.7z" />,
  spark: <path d="M32 9c2 12 5 15 17 17-12 2-15 5-17 17-2-12-5-15-17-17 12-2 15-5 17-17zM47 39c.8 4.5 2 5.7 6.5 6.5-4.5.8-5.7 2-6.5 6.5-.8-4.5-2-5.7-6.5-6.5 4.5-.8 5.7-2 6.5-6.5z" />,
  flame: <path d="M33 9c2 9 13 13 13 27a14 14 0 0 1-28 0c0-7 4-11 6-13 0 5 2 8 5 9-1-9 1-17 4-23z" />,
  trophy: (
    <g>
      <path d="M21 12h22v12a11 11 0 0 1-22 0z" />
      <path d="M21 15h-6c0 8 3 12 8 13M43 15h6c0 8-3 12-8 13" fill="none" strokeWidth="3" className="i3d-stroke" />
      <path d="M29 34h6v7h6v6H23v-6h6z" />
    </g>
  ),
  sun: (
    <g>
      <circle cx="32" cy="32" r="10" />
      {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => (
        <rect key={a} x="30" y="8" width="4" height="9" rx="2" transform={`rotate(${a} 32 32)`} />
      ))}
    </g>
  ),
  family: (
    <g>
      <circle cx="21" cy="19" r="5.5" /><path d="M12 47c0-11 4-18 9-18s9 7 9 18z" />
      <circle cx="43" cy="19" r="5.5" /><path d="M34 47c0-11 4-18 9-18s9 7 9 18z" />
      <circle cx="32" cy="31" r="4.2" /><path d="M25.5 52c0-8 3-13 6.5-13s6.5 5 6.5 13z" />
    </g>
  ),
  medal: (
    <g>
      <path d="M22 10h8l4 14h-8zM42 10h-8l-4 14h8z" />
      <circle cx="32" cy="38" r="13" />
      <path d="M32 31l2.2 4.6 5 .6-3.7 3.4 1 5-4.5-2.5-4.5 2.5 1-5-3.7-3.4 5-.6z" className="i3d-dark" />
    </g>
  ),
  crown: <path d="M12 22l10 9 10-15 10 15 10-9-4 24H16zM16 49h32v4H16z" />,
  rocket: (
    <g>
      <path d="M32 9c8 6 11 16 9 28H23c-2-12 1-22 9-28z" />
      <circle cx="32" cy="24" r="4" className="i3d-dark" />
      <path d="M23 31l-7 8 1 6 7-4zM41 31l7 8-1 6-7-4zM27 40h10l-2 9h-6z" />
    </g>
  ),
  bell: <path d="M32 10a3 3 0 0 1 3 3v1.5c6 1.5 9 6.5 9 13V37l4 6H16l4-6v-9.5c0-6.5 3-11.5 9-13V13a3 3 0 0 1 3-3zM27 46h10a5 5 0 0 1-10 0z" />,
  heart: <path d="M32 50S13 38.5 13 25.5A9.5 9.5 0 0 1 32 21a9.5 9.5 0 0 1 19 4.5C51 38.5 32 50 32 50z" />,
  freeze: (
    // Solid stroke: a gradient sized to its shape cannot paint a zero-width straight line.
    <g fill="none" stroke="#ffffff" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round">
      {[0, 60, 120].map((a) => (
        <g key={a} transform={`rotate(${a} 32 32)`}>
          <path d="M32 11v42" /><path d="M25 16l7 6 7-6M25 48l7-6 7 6" />
        </g>
      ))}
    </g>
  ),
  moon: <path d="M40 11a21 21 0 1 0 13 33A17 17 0 0 1 40 11z" />,
  palette: (
    <g>
      <path d="M32 11c-12 0-21 8.5-21 20 0 10 8 17 16 17 4 0 4-3 2.5-5.5S29 37 33 37h6c7 0 14-4 14-11 0-9-9-15-21-15z" />
      <circle cx="22" cy="28" r="3.2" className="i3d-dark" /><circle cx="29" cy="20" r="3.2" className="i3d-dark" /><circle cx="39" cy="20" r="3.2" className="i3d-dark" /><circle cx="45" cy="28" r="3.2" className="i3d-dark" />
    </g>
  ),
  gem: (
    <g>
      <path d="M21 14h22l9 12-20 25-20-25z" />
      <path d="M12 26h40M24 14l-3 12 11 25 11-25-3-12" fill="none" strokeWidth="2.4" strokeLinejoin="round" className="i3d-stroke-dark" />
    </g>
  ),
  planet: (
    <g>
      <circle cx="32" cy="32" r="13" />
      <ellipse cx="32" cy="32" rx="25" ry="8" transform="rotate(-20 32 32)" fill="none" strokeWidth="3.4" className="i3d-stroke" />
    </g>
  ),
  om: <text x="32" y="47" textAnchor="middle" fontSize="40" fontWeight="700" fontFamily="'Noto Sans Devanagari', system-ui, sans-serif">ॐ</text>,
  scroll: (
    <g>
      <path d="M18 12h26a6 6 0 0 1 6 6v28a6 6 0 0 1-6 6H20a6 6 0 0 1-6-6V16a4 4 0 0 1 4-4z" />
      <path d="M22 23h20M22 31h20M22 39h13" fill="none" strokeWidth="3" strokeLinecap="round" className="i3d-stroke-dark" />
    </g>
  ),
  eye: (
    <g>
      <path d="M8 32s9-15 24-15 24 15 24 15-9 15-24 15S8 32 8 32z" />
      <circle cx="32" cy="32" r="8" className="i3d-dark" /><circle cx="35" cy="29" r="2.5" />
    </g>
  ),
  numbers: <text x="32" y="45" textAnchor="middle" fontSize="30" fontWeight="800" fontFamily="system-ui, sans-serif">123</text>,
  calendar: (
    <g>
      <rect x="12" y="15" width="40" height="36" rx="6" />
      <rect x="12" y="15" width="40" height="10" rx="5" className="i3d-dark" />
      <rect x="20" y="10" width="4" height="10" rx="2" /><rect x="40" y="10" width="4" height="10" rx="2" />
      <path d="M23 38l6 5 12-11" fill="none" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" className="i3d-stroke-dark" />
    </g>
  ),
}

/**
 * <Icon3D name="water" size={44} />
 * `locked` renders the icon desaturated (for badges not yet earned).
 * `tier` adds a bronze / silver / gold rim (badges).
 */
export default function Icon3D({ name, size = 44, locked = false, tier, title, className = '' }) {
  const id = useId().replace(/:/g, '')
  const [light, dark] = PALETTE[name] || PALETTE.star
  const rim = { bronze: ['#f4c79b', '#9a5a2b'], silver: ['#f1f5f9', '#94a3b8'], gold: ['#fef3c7', '#d4a017'] }[tier]
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      className={`icon3d ${locked ? 'icon3d-locked' : ''} ${className}`}
      role={title ? 'img' : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
      focusable="false"
    >
      <defs>
        <linearGradient id={`t${id}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={light} />
          <stop offset="1" stopColor={dark} />
        </linearGradient>
        <linearGradient id={`g${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="1" stopColor="#e7e5f4" />
        </linearGradient>
        <linearGradient id={`h${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity="0.55" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
        {rim && (
          <linearGradient id={`r${id}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor={rim[0]} />
            <stop offset="1" stopColor={rim[1]} />
          </linearGradient>
        )}
        <filter id={`s${id}`} x="-20%" y="-20%" width="140%" height="150%">
          <feDropShadow dx="0" dy="1.6" stdDeviation="1.4" floodColor={dark} floodOpacity="0.85" />
        </filter>
      </defs>
      {rim && <rect x="0.5" y="0.5" width="63" height="63" rx="17" fill={`url(#r${id})`} />}
      <rect x={rim ? 3 : 1} y={rim ? 3 : 1} width={rim ? 58 : 62} height={rim ? 58 : 62} rx={rim ? 15 : 16} fill={`url(#t${id})`} />
      <path d={`M${rim ? 5 : 3} 20 Q32 ${rim ? 30 : 31} ${rim ? 59 : 61} 20 V${rim ? 17 : 16} a${rim ? 12 : 13} ${rim ? 12 : 13} 0 0 0 -${rim ? 12 : 13} -${rim ? 12 : 13} H${rim ? 17 : 16} a${rim ? 12 : 13} ${rim ? 12 : 13} 0 0 0 -${rim ? 12 : 13} ${rim ? 12 : 13}z`} fill={`url(#h${id})`} />
      <g fill={`url(#g${id})`} stroke={`url(#g${id})`} strokeWidth="0" filter={`url(#s${id})`} style={{ '--i3d-dark': dark }}>
        {GLYPHS[name] || GLYPHS.star}
      </g>
    </svg>
  )
}

export const ICON_NAMES = Object.keys(GLYPHS)
