// The 404 page as a launchpad (drawn by app/global-not-found.js only): a "404"
// whose 0 is a little zodiac wheel with a puzzled comet that has slipped its
// orbit, a "Looking for Leo?" / "Did you mean Leo?" for addresses that look like a
// sign or page, the Sun and Moon signs right now as a reason to stay, the main
// destinations, all twelve signs and a last "Explore everything" exit.
//
// Styles: components/lost/lost.css, imported by app/site-styles.js. Importing it
// here instead would not keep it off other pages: Next 15.5 bundles
// global-not-found.js into every route's entry, so its CSS joins the shared chunk
// anyway (checked: same 154 KB stylesheet), only with a less explicit order.
// Server component. The only JavaScript it adds is the "Go back" button. It must
// not be imported by app/[locale]/not-found.js: Next renders that file into every
// page, and this one reads the request and the clock.
import { getTranslations } from 'next-intl/server'
import { Link } from '@/i18n/navigation'
import StarField from '@/components/StarField'
import Icon3D from '@/components/Icon3D'
import SignGlyph from '@/components/SignGlyph'
import { getAllSigns } from '@/lib/zodiacData'
import { skyAt } from '@/lib/skyNow'
import { SIGN_GLYPHS } from '@/lib/signGlyphs'
import LostBack from './LostBack'

const PAGE_LINKS = {
  horoscope: ['/horoscope', 'horoscope'], today: ['/today', 'today'], signs: ['/signs', 'signs'],
  compatibility: ['/compatibility', 'compatibility'], kundli: ['/kundli', 'kundli'], panchang: ['/panchang', 'panchang'],
  eclipse: ['/eclipse', 'eclipse'], family: ['/family', 'family'], explore: ['/explore', 'explore'],
}

const TILES = [
  { key: 'today', href: '/today', icon: 'sun' },
  { key: 'horoscope', href: '/horoscope', icon: 'moon' },
  { key: 'compatibility', href: '/compatibility', icon: 'heart' },
  { key: 'finder', href: '/#finder', icon: 'star' },
  { key: 'kundli', href: '/kundli', icon: 'scroll' },
  { key: 'panchang', href: '/panchang', icon: 'om' },
]

/** A sign glyph, drawn with strokes so it is the same gold on every device. */
function Glyph({ index, size = 28, className = 'lost-glyph' }) {
  return (
    <svg className={className} width={size} height={size} viewBox="-12 -12 24 24" aria-hidden="true" focusable="false">
      <path d={SIGN_GLYPHS[index]} />
    </svg>
  )
}

// The 0 of "404": an engraved gold ring with the twelve cusps, a violet planet
// that has drifted off-centre and a comet leaving its dashed orbit.
function OrbitZero() {
  const ticks = Array.from({ length: 12 }, (_, i) => {
    const a = (i * 30 * Math.PI) / 180
    const p = (r) => [Math.round(100 + r * Math.cos(a)), Math.round(100 + r * Math.sin(a))]
    const [x0, y0] = p(76), [x1, y1] = p(87)
    return `M${x0} ${y0}L${x1} ${y1}`
  }).join('')
  return (
    <svg className="lost-zero" viewBox="0 0 200 200" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="lost-gold" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#f8e08e" />
          <stop offset=".45" stopColor="#d4af37" />
          <stop offset="1" stopColor="#8a6a14" />
        </linearGradient>
        <radialGradient id="lost-planet" cx=".35" cy=".3" r=".8">
          <stop offset="0" stopColor="#b79bff" />
          <stop offset=".55" stopColor="#6c3fc5" />
          <stop offset="1" stopColor="#24104f" />
        </radialGradient>
        <linearGradient id="lost-tail" x1="1" y1="0" x2="0" y2="0">
          <stop offset="0" stopColor="#f5d060" stopOpacity=".9" />
          <stop offset="1" stopColor="#f5d060" stopOpacity="0" />
        </linearGradient>
      </defs>
      <g className="lost-ring">
        <circle cx="100" cy="100" r="93" fill="none" stroke="url(#lost-gold)" strokeWidth="8" />
        <circle cx="100" cy="100" r="83" fill="none" stroke="#d4af37" strokeOpacity=".5" strokeWidth="1.2" />
        <circle cx="100" cy="100" r="72" fill="none" stroke="#d4af37" strokeOpacity=".3" strokeWidth="1" strokeDasharray="1.5 4.6" />
        <path d={ticks} stroke="#e6c766" strokeOpacity=".8" strokeWidth="2.4" strokeLinecap="round" />
      </g>
      <ellipse className="lost-orbit" cx="100" cy="100" rx="66" ry="26" transform="rotate(-24 100 100)" fill="none" stroke="#f5d060" strokeOpacity=".55" strokeWidth="1.8" strokeDasharray="4 6" />
      <g className="lost-planet">
        <circle cx="92" cy="106" r="33" fill="url(#lost-planet)" />
        <path d="M70 94a33 33 0 0 1 36-18" fill="none" stroke="#fff" strokeOpacity=".35" strokeWidth="3" strokeLinecap="round" />
        <ellipse cx="92" cy="106" rx="50" ry="11" transform="rotate(-18 92 106)" fill="none" stroke="url(#lost-gold)" strokeWidth="3.4" />
      </g>
      {/* The comet, a little puzzled: two blinking eyes and a "?" spark. */}
      <g className="lost-comet">
        <path d="M150 42 L 106 60 L 154 52 Z" fill="url(#lost-tail)" />
        <circle cx="154" cy="46" r="13" fill="#f5d060" fillOpacity=".22" />
        <circle cx="154" cy="46" r="8" fill="#fff6d5" />
        <g className="lost-eyes" fill="#2d1066">
          <circle cx="151" cy="45.8" r="1.5" />
          <circle cx="156.8" cy="44.6" r="1.5" />
        </g>
        <path className="lost-q" d="M166 22a6 6 0 1 1 8.6 5.4c-2.1 1-3 2.3-3 4.4M171.6 38.2v.2" fill="none" stroke="#f5d060" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
      </g>
    </svg>
  )
}

/**
 * @param {{ locale: string, hint: { kind: 'sign' | 'page', key: string, exact: boolean } | null, now?: Date }} props
 */
export default async function LostPage({ locale, hint, now = new Date() }) {
  const t = await getTranslations({ locale, namespace: 'lost' })
  const nf = await getTranslations({ locale, namespace: 'notFound' })
  const home = await getTranslations({ locale, namespace: 'home' })
  const nav = await getTranslations({ locale, namespace: 'nav' })
  const signs = getAllSigns(locale)

  // The Sun's and Moon's signs right now (tropical), from the home wheel's own
  // series (lib/skyNow.js), so the two pages never disagree near an ingress.
  const pos = skyAt(now.getTime())
  const sun = signs[Math.floor(pos.sun / 30)]
  const moon = signs[Math.floor(pos.moon / 30)]
  const sky = [
    { body: 'sun', sign: sun, label: home('sunIn', { sign: sun.name }) },
    { body: 'moon', sign: moon, label: home('moonIn', { sign: moon.name }) },
  ]

  // A sign: "Looking for Leo?" when the address spelt a name, "Did you mean Leo?"
  // for a typo. A page: "Looking for the Horoscope page?" either way, since a bare
  // label ("Looking for Today?") reads as a question about the day.
  const b = (c) => <strong>{c}</strong>
  const ask = (name) => t.rich(hint.exact ? 'lookingFor' : 'didYouMean', { name, b })
  let suggestion = null
  if (hint?.kind === 'sign') {
    const sign = signs.find((s) => s.slug === hint.key)
    if (sign) suggestion = { href: `/signs/${sign.slug}`, sign, q: ask(t('signName', { name: sign.name })), sub: t('signGo', { dates: sign.dates.tropical }) }
  } else if (hint?.kind === 'page' && PAGE_LINKS[hint.key]) {
    const [href, label] = PAGE_LINKS[hint.key]
    suggestion = { href, q: t.rich('pageHint', { name: nav(label), b }), sub: t('hintGo') }
  }

  return (
    <div className="lost">
      <section className="lost-hero" aria-labelledby="lost-title">
        <StarField density="dense" />
        <div className="container lost-hero-inner">
          <div className="lost-numerals" aria-hidden="true">
            <span className="lost-four">4</span>
            <OrbitZero />
            <span className="lost-four">4</span>
          </div>
          <p className="eyebrow lost-eyebrow">{t('eyebrow')}</p>
          <h1 className="lost-title" id="lost-title">{nf('title')}</h1>
          <p className="lost-lead">{t('lead')}</p>

          {suggestion && (
            <Link href={suggestion.href} className="lost-hint glass">
              {suggestion.sign
                ? <SignGlyph sign={suggestion.sign} size={52} className="lost-hint-art" />
                : <span className="lost-hint-badge" aria-hidden="true"><i className="fas fa-compass" /></span>}
              <span className="lost-hint-text">
                <span className="lost-hint-q">{suggestion.q}</span>
                <span className="lost-hint-go">{suggestion.sub}</span>
              </span>
              <i className="fas fa-arrow-right lost-hint-arrow" aria-hidden="true" />
            </Link>
          )}

          <div className="lost-actions">
            <Link href="/" className={`btn ${suggestion ? 'btn-outline-cosmic' : 'btn-gold'} px-4`}>
              <i className="fas fa-house me-2" aria-hidden="true" />{t('home')}
            </Link>
          </div>
          <LostBack label={t('back')} />
        </div>
      </section>

      <section className="lost-more container" aria-labelledby="lost-tiles-title">
        <div className="lost-grid">
          <div className="lost-sky glass">
            <h2 className="lost-h2">{t('skyTitle')}</h2>
            <ul className="lost-sky-list">
              {sky.map(({ body, sign, label }) => (
                <li key={body}>
                  <Link href={`/signs/${sign.slug}`} className="lost-sky-row">
                    <span className={`lost-sky-body lost-sky-${body}`} aria-hidden="true" />
                    <span className="lost-sky-label">{label}</span>
                    <Glyph index={signs.indexOf(sign)} size={24} />
                  </Link>
                </li>
              ))}
            </ul>
            <p className="lost-sky-note">{home('wheelSystem')}</p>
            <Link href="/horoscope" className="lost-sky-cta">
              {t('skyCta')}<i className="fas fa-arrow-right ms-2" aria-hidden="true" />
            </Link>
          </div>

          <div className="lost-tiles-wrap">
            <h2 className="lost-h2" id="lost-tiles-title">{t('tilesTitle')}</h2>
            <ul className="lost-tiles">
              {TILES.map(({ key, href, icon }) => (
                <li key={key}>
                  <Link href={href} className="lost-tile glass">
                    <Icon3D name={icon} size={44} />
                    <span className="lost-tile-text">
                      <span className="lost-tile-title">{t(`tiles.${key}.title`)}</span>
                      <span className="lost-tile-sub">{t(`tiles.${key}.text`)}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <nav className="lost-signs" aria-labelledby="lost-signs-title">
          <h2 className="lost-h2" id="lost-signs-title">{t('signsTitle')}</h2>
          <ul className="lost-sign-strip">
            {signs.map((s, i) => (
              <li key={s.slug}>
                <Link href={`/signs/${s.slug}`} className={`lost-sign${s.slug === suggestion?.sign?.slug ? ' is-suggested' : ''}`}>
                  <Glyph index={i} size={26} />
                  <span>{s.name}</span>
                </Link>
              </li>
            ))}
          </ul>
          <p className="lost-explore">
            <Link href="/explore" className="lost-explore-link">
              {t('exploreAll')}<i className="fas fa-arrow-right ms-2" aria-hidden="true" />
            </Link>
          </p>
        </nav>
      </section>
    </div>
  )
}
