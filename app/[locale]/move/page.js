import { setRequestLocale } from 'next-intl/server'
import { buildMetadata } from '@/lib/seo'
import MoveView from '@/components/move/MoveView'

// Where an old address sends this phone's data (docs/MOVE.md). The data arrives in the
// #fragment, which never reaches the server, so the page itself is static. Not for search
// results, and not in the sitemap.
const strings = (locale) => import(`@/messages/move/${locale}.json`).then((m) => m.default)

export async function generateMetadata({ params }) {
  const { locale } = await params
  const { page } = await strings(locale)
  return {
    ...buildMetadata({ locale, path: '/move', title: page.metaTitle, description: page.metaDescription }),
    robots: { index: false, follow: false },
  }
}

export default async function Page({ params }) {
  const { locale } = await params
  setRequestLocale(locale)
  return <MoveView messages={await strings(locale)} />
}
