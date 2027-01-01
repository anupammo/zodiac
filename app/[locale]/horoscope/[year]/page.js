import { setRequestLocale } from 'next-intl/server'
import YearHubPage from '@/components/yearly/YearHubPage'
import { yearParams, yearlyMetadata, hubPath, ogPath } from '@/lib/yearly/pages'
import { yearlyText } from '@/lib/yearly/content'
import { yearlyFmt, fill } from '@/lib/yearly/compose'

// The western yearly hub (docs/YEARLY_2027.md). Static: built once per year and language,
// no database, no revalidation (the sky of a year does not change).
const SYSTEM = 'western'
export const dynamicParams = false
export const generateStaticParams = yearParams

export async function generateMetadata({ params }) {
  const { locale, year } = await params
  const t = yearlyText(locale)
  const v = { year: yearlyFmt(locale, Number(year)).year }
  return yearlyMetadata({
    locale, path: hubPath(SYSTEM, year), type: 'website', title: fill(t.meta.hubTitle[SYSTEM], v) || year,
    description: fill(t.meta.hubDescription[SYSTEM], v), image: ogPath(SYSTEM, year),
  })
}

export default async function Page({ params }) {
  const { locale, year } = await params
  setRequestLocale(locale)
  return <YearHubPage locale={locale} system={SYSTEM} year={Number(year)} />
}
