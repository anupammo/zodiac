import { siteUrl } from '@/lib/site'

export default function robots() {
  return {
    rules: [{ userAgent: '*', allow: '/', disallow: ['/offline'] }],
    sitemap: `${siteUrl}/sitemap.xml`,
  }
}
