// Server side: the do's and don'ts pools of one language, ready for lib/kit/compose.js.
// English holds [text, tags]; Hindi and Bengali hold text only, item for item. Every
// item gets an id from its path and position and English's tags, so all three
// languages pick the same items on the same day and the tags can never drift apart.
// Pages pass the result down as a prop (only the current language).
import en from '@/content/kit/en'
import hi from '@/content/kit/hi'
import bn from '@/content/kit/bn'
import enMsg from '@/messages/en.json'
import hiMsg from '@/messages/hi.json'
import bnMsg from '@/messages/bn.json'

const TEXT = { en, hi, bn }
const MSG = { en: enMsg, hi: hiMsg, bn: bnMsg }

function zip(master, local, path) {
  if (Array.isArray(master)) {
    return master.map((item, i) => {
      const id = `${path}.${i}`
      if (Array.isArray(item)) return { id, text: Array.isArray(local[i]) ? local[i][0] : local[i], tags: item[1] }
      return { id, text: local[i], tags: [] }
    })
  }
  if (typeof master === 'string') return local
  const out = {}
  for (const k of Object.keys(master)) out[k] = zip(master[k], local?.[k], path ? `${path}.${k}` : k)
  return out
}

const cache = new Map()
/** Pools for a locale: { generic, element, area, month, year, sky, moon: { do, dont } }. */
export function poolsFor(locale) {
  const l = TEXT[locale] ? locale : 'en'
  if (cache.has(l)) return cache.get(l)
  const p = zip(en, TEXT[l], '')
  const c = MSG[l].cosmic
  p.moon = { do: c.moonDo, dont: c.moonDont }
  cache.set(l, p)
  return p
}
