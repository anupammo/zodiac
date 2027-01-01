// Links to the sky explainers (/sky/<slug>) whose event is near, for the horoscope, sign,
// eclipse and explore pages. Server component (reads content/sky, which never reaches
// the browser); renders nothing when no explainer is current. `day` is the India-time
// day the page is rendered for; `only` limits it to one kind ('lunar', 'mercury' or 'sankranti').
import { useLocale } from 'next-intl'
import ListRows from '@/components/ListRows'
import { siteDayKey } from '@/lib/siteDay'
import { EXPLAINERS, currentExplainers } from '@/lib/sky/explainers'
import { skyContent, skyTeaser } from '@/lib/sky/content'

export default function SkyLinks({ day = siteDayKey(), only, id = 'sky-soon', title = true, className = '' }) {
  const locale = useLocale()
  const slugs = currentExplainers(day).filter((s) => !only || EXPLAINERS[s].kind === only)
  if (!slugs.length) return null
  const rows = slugs.map((s) => skyTeaser(s, locale)).map((t) => ({ href: `/sky/${t.slug}`, icon: t.icon, title: t.title, subtitle: t.short }))
  return (
    <section className={className} aria-labelledby={id}>
      <h2 id={id} className={title ? 'app-section-title' : 'visually-hidden'}>{skyContent(locale).ui.soon}</h2>
      <ListRows rows={rows} labelledBy={id} />
    </section>
  )
}
