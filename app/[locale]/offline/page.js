import { getTranslations, setRequestLocale } from 'next-intl/server'
import { routing } from '@/i18n/routing'
import { localePath } from '@/lib/site'
import { getAllSigns } from '@/lib/zodiacData'
import StarField from '@/components/StarField'
import ReloadButton from '@/components/ReloadButton'
import OfflinePages from '@/components/OfflinePages'

export async function generateMetadata({ params }) {
  const { locale } = await params
  const t = await getTranslations({ locale, namespace: 'meta' })
  return { title: t('offlineTitle'), robots: { index: false } }
}

// The service worker stores ONE copy of this page and shows it for any page
// that can't load offline. The URL in the address bar is still the page the
// visitor asked for, so this script reads its language prefix (/hi, /bn) and
// shows the matching block before anything paints. English is the default.
const pickLanguage = `(function(){var m=/^\\/(hi|bn)(\\/|$)/.exec(location.pathname);var l=m?m[1]:'en';var d=document.documentElement;d.lang=l;d.setAttribute('data-offline-lang',l);d.classList.add('offline-page');})();`

export default async function OfflinePage({ params }) {
  const { locale } = await params
  setRequestLocale(locale)

  const blocks = []
  const labels = {}
  for (const l of routing.locales) {
    const t = await getTranslations({ locale: l, namespace: 'offline' })
    const nav = await getTranslations({ locale: l, namespace: 'nav' })
    const meta = await getTranslations({ locale: l, namespace: 'meta' })
    const pwa = await getTranslations({ locale: l, namespace: 'pwa' })
    const app = await getTranslations({ locale: l, namespace: 'app' })
    blocks.push({ l, t: { titleStart: t('titleStart'), titleHighlight: t('titleHighlight'), text: t('text'), noConnection: t('noConnection'), home: t('home'), retry: t('retry') } })
    labels[l] = {
      title: pwa('offlineAvailable'), none: pwa('offlineNone'),
      home: nav('home'), signs: nav('signs'), horoscope: nav('horoscope'), compatibility: nav('compatibility'),
      today: nav('today'), kundli: nav('kundli'), panchang: nav('panchang'), family: nav('family'), achievements: app('awardsTitle'), explore: nav('explore'),
      about: meta('aboutTitle'), privacy: meta('privacyTitle'), terms: meta('termsTitle'),
      signNames: Object.fromEntries(getAllSigns(l).map((s) => [s.slug, s.name])),
    }
  }

  return (
    <section className="hero-section offline-hero">
      <script dangerouslySetInnerHTML={{ __html: pickLanguage }} />
      <StarField />
      <div className="container text-center py-5 layer-above">
        <div className="animate-float mb-4 emoji-3xl" aria-hidden="true">🌌</div>
        {blocks.map(({ l, t }) => (
          <div key={l} lang={l} className="offline-block">
            <h1 className="offline-title">
              {t.titleStart} <span className="shimmer-text">{t.titleHighlight}</span>
            </h1>
            <p className="offline-text">{t.text}</p>
            <div className="p-4 rounded-4 d-inline-block mb-4 offline-box">
              <p>
                <i className="fas fa-wifi me-2 text-love" aria-hidden="true" />
                {t.noConnection}
              </p>
            </div>
            <div className="d-flex gap-3 justify-content-center flex-wrap">
              <a href={localePath(l, '')} className="btn btn-gold px-4">
                <i className="fas fa-home me-2" aria-hidden="true" />
                {t.home}
              </a>
              <ReloadButton label={t.retry} />
            </div>
          </div>
        ))}
        <OfflinePages labels={labels} />
      </div>
    </section>
  )
}
