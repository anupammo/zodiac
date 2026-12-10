// Three concentric progress rings: Move, Hydrate, Rest. Values are 0..1 (null = not tracked).
const RINGS = [
  { key: 'move', colors: ['#fbbf24', '#f97316'], r: 52 },
  { key: 'hydrate', colors: ['#67e8f9', '#0ea5e9'], r: 39 },
  { key: 'rest', colors: ['#c4b5fd', '#8b5cf6'], r: 26 },
]

export default function Rings({ values, size = 132, label }) {
  return (
    <svg width={size} height={size} viewBox="0 0 120 120" className="rings" role="img" aria-label={label}>
      <defs>
        {RINGS.map(({ key, colors }) => (
          <linearGradient key={key} id={`ring-${key}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor={colors[0]} /><stop offset="1" stopColor={colors[1]} />
          </linearGradient>
        ))}
      </defs>
      {RINGS.map(({ key, r }) => {
        const v = values?.[key]
        const c = 2 * Math.PI * r
        return (
          <g key={key} transform="rotate(-90 60 60)" opacity={v == null ? 0.25 : 1}>
            <circle cx="60" cy="60" r={r} fill="none" stroke={`url(#ring-${key})`} strokeOpacity="0.18" strokeWidth="10" />
            <circle
              cx="60" cy="60" r={r} fill="none" stroke={`url(#ring-${key})`} strokeWidth="10" strokeLinecap="round"
              strokeDasharray={c} strokeDashoffset={c * (1 - Math.min(1, v || 0))} className="ring-arc"
            />
          </g>
        )
      })}
    </svg>
  )
}
