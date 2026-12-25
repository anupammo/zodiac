import { COLOR_HEX } from '@/lib/cosmic/data'

/** A colour chip: swatch dot plus the colour's name (never colour alone). Server or client. */
export default function Swatch({ color, label }) {
  return <span className="swatch-chip"><span className="dot" style={{ background: COLOR_HEX[color] }} aria-hidden="true" />{label}</span>
}
