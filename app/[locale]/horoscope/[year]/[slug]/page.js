import { setRequestLocale } from 'next-intl/server'
import YearSignPage from '@/components/yearly/YearSignPage'
import { signParams, signModel, yearlyMetadata, signPath, ogPath } from '@/lib/yearly/pages'

// A sign's western yearly forecast (docs/YEARLY_2027.md). Static: twelve signs per year and
// language; anything else is a 404 before rendering (dynamicParams, and the middleware).
const SYSTEM = 'western'
export const dynamicParams = false
export const generateStaticParams = signParams

export async function generateMetadata({ params }) {
  const { locale, year, slug } = await params
  const { page } = signModel(locale, SYSTEM, year, slug)
  return yearlyMetadata({ locale, path: signPath(SYSTEM, slug, year), title: page.title, description: page.description, image: ogPath(SYSTEM, year, slug), imageAlt: page.h1 })
}

export default async function Page({ params }) {
  const { locale, year, slug } = await params
  setRequestLocale(locale)
  return <YearSignPage locale={locale} system={SYSTEM} year={Number(year)} slug={slug} />
}
