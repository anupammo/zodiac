import { getTranslations, setRequestLocale } from 'next-intl/server'
import { buildMetadata } from '@/lib/seo'
import FamilyView from '@/components/wellness/FamilyView'
import ProfilesScript from '@/components/wellness/ProfilesScript'
import { getAllSigns } from '@/lib/zodiacData'

// Personal, on-device dashboard: useful to people, not to search results.
export async function generateMetadata({ params }) {
  const { locale } = await params
  const t = await getTranslations({ locale, namespace: 'meta' })
  return {
    ...buildMetadata({ locale, path: '/family', title: t('familyTitle'), description: t('familyDescription') }),
    robots: { index: false, follow: true },
  }
}

export default async function Page({ params }) {
  const { locale } = await params
  setRequestLocale(locale)
  // Only the strengths and watch-outs the member cards show, in this language.
  const traits = Object.fromEntries(getAllSigns(locale).map((s) => [s.slug, { positive: s.traits.positive.slice(0, 5), negative: s.traits.negative.slice(0, 4) }]))
  // Hold the first paint until the screen's text has been parsed, so it paints in that
  // first frame instead of after a frame with only the nav (see the home page). React
  // hoists the link into <head>; browsers without rel="expect" ignore it.
  return <><link rel="expect" href="#family-empty" blocking="render" /><ProfilesScript /><FamilyView traits={traits} /></>
}
