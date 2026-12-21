import { getTranslations, setRequestLocale } from 'next-intl/server'
import { buildMetadata, pageGraph, pageDates, absoluteUrl } from '@/lib/seo'
import en from '@/content/pages/en.json'
import hi from '@/content/pages/hi.json'
import bn from '@/content/pages/bn.json'
import PageHeader from '@/components/PageHeader'
import JsonLd from '@/components/JsonLd'
import ShareBar from '@/components/ShareBar'
import { Link } from '@/i18n/navigation'
import { supportEmail } from '@/lib/site'
import { APP_VERSION, buildDate } from '@/lib/pwa/version'

const content = { en, hi, bn }
const PAGE_TYPES = { about: 'AboutPage', privacy: 'WebPage', terms: 'WebPage' }
// Legal pages keep their visible "Updated" line; readers need to know which version applies.
const LEGAL = new Set(['privacy', 'terms'])

// Shared builder for the About / Privacy / Terms pages.
export function infoMetadata(page) {
  return async function generateMetadata({ params }) {
    const { locale } = await params
    const t = await getTranslations({ locale, namespace: 'meta' })
    return buildMetadata({ locale, path: `/${page}`, title: t(`${page}Title`), description: t(`${page}Description`), page })
  }
}

export function infoPage(page) {
  return async function InfoPage({ params }) {
    const { locale } = await params
    setRequestLocale(locale)
    const meta = await getTranslations('meta')
    const nav = await getTranslations('nav')
    const fb = await getTranslations('feedback')
    const up = await getTranslations('update')
    const body = (content[locale] || content.en)[page]
    const title = meta(`${page}Title`)
    const path = `/${page}`
    const crumbs = [{ name: nav('home'), path: '' }, { name: title, path }]
    const graph = pageGraph({ locale, path, page, pageType: PAGE_TYPES[page], title, description: meta(`${page}Description`), crumbs })

    return (
      <>
        <JsonLd data={graph} />
        <article>
          <PageHeader
            crumbs={crumbs}
            title={title}
            subtitle={body.lead}
            dates={LEGAL.has(page) ? pageDates(page, locale) : undefined}
            width={820}
          />
          <div className="section-dark py-5">
            <div className="container prose-cosmic" style={{ maxWidth: 820 }}>
              {body.sections.map((s, i) => (
                <section key={i} aria-labelledby={`${page}-s${i}`}>
                  <h2 id={`${page}-s${i}`}>{s.h}</h2>
                  {s.list && (
                    <ul>
                      {s.list.map((item, j) => <li key={j}>{item}</li>)}
                    </ul>
                  )}
                  {(s.p || []).map((para, j) => <p key={j}>{para}</p>)}
                </section>
              ))}
              <aside className="contact-block" aria-labelledby={`${page}-contact`}>
                <h2 id={`${page}-contact`} className="h5">{fb('contactTitle')}</h2>
                <p className="mb-2">{fb('contactBody')}</p>
                <p className="mb-0 d-flex flex-wrap gap-3 align-items-center">
                  <Link href={`/feedback?from=${page}`} className="btn btn-cosmic btn-sm px-3"><i className="fas fa-comment-dots me-2" aria-hidden="true" />{fb('cta')}</Link>
                  {supportEmail && <a href={`mailto:${supportEmail}`} className="footer-link"><i className="fas fa-envelope me-2" aria-hidden="true" />{supportEmail}</a>}
                </p>
              </aside>
              {page === 'about' && (
                <p className="app-version small muted mt-4 mb-0">{up('version', { version: APP_VERSION, date: buildDate(locale) })}</p>
              )}
            </div>
          </div>
        </article>
        <ShareBar url={absoluteUrl(locale, path)} title={title} />
      </>
    )
  }
}
