// Message namespaces sent to the browser. Server components read every namespace on
// the server and need none of these; client components ('use client', and anything
// they import) read only what their provider holds:
// - DOCUMENT_NAMESPACES: the provider in components/LocaleDocument.js, around every
//   page: the nav, tab bar, app-wide helpers and the error / loading / 404 screens.
// - ROUTE_NAMESPACES[route]: added by components/RouteMessages.js for the pages in that
//   folder under app/[locale] (its layout.js; the home page, route '', wraps itself).
//   A folder inside another (signs/[slug] in signs) gets both lists.
//
// A namespace missing here shows as MISSING_MESSAGE in the console and its keys render
// as "namespace.key". tests/unit/clientNamespaces.test.mjs follows each page's imports
// and fails when a list misses (or no longer needs) a namespace; to see what each
// route needs: node tools/client-namespaces.mjs
export const DOCUMENT_NAMESPACES = ['errors', 'familySync', 'footer', 'install', 'nav', 'oldApp', 'status', 'update']

export const ROUTE_NAMESPACES = {
  '': ['app', 'cosmic', 'finder', 'kit', 'pushAsk', 'reminders', 'share', 'terms', 'whatsapp'],
  about: ['share'],
  account: ['account', 'app'],
  achievements: ['app', 'badges', 'common', 'feedback', 'growth', 'ranks', 'share', 'shareCard'],
  compatibility: ['app', 'compatibility', 'share'],
  'compatibility/invite': [],
  eclipse: ['astro', 'eclipse', 'share'],
  explore: [],
  family: ['app', 'astro', 'cosmic', 'finder', 'regional', 'tasks'],
  'family/join': [],
  feedback: ['feedback'],
  // The daily horoscope sits in a route group so its namespaces don't reach /horoscope/<year>.
  'horoscope/(daily)': ['app', 'cosmic', 'horoscope', 'kit', 'pushAsk', 'reminders', 'share', 'terms', 'whatsapp'],
  'horoscope/[year]': ['app', 'finder', 'kit', 'pushAsk', 'reminders', 'share', 'terms', 'whatsapp'],
  'horoscope/[year]/[slug]': [],
  kundli: ['astro', 'share'],
  move: ['account'],
  offline: [],
  panchang: ['astro', 'share'],
  privacy: ['share'],
  'rashifal/[year]': ['app', 'finder', 'kit', 'pushAsk', 'reminders', 'share', 'terms', 'whatsapp'],
  'rashifal/[year]/[slug]': [],
  signs: ['share'],
  'signs/[slug]': ['app', 'kit', 'pushAsk', 'reminders', 'whatsapp'],
  'sky/[slug]': ['share'],
  terms: ['share'],
  today: ['account', 'app', 'astro', 'badges', 'common', 'cosmic', 'finder', 'plans', 'pushAsk', 'ranks', 'regional', 'reminders', 'shareCard', 'smart', 'tasks', 'whatsapp'],
}

// 'status' is not a namespace of messages/*.json: it is built here for
// components/wellness/StatusSync.js (on every page), which needs a few strings from
// four large namespaces for its notification lines.
function statusMessages(messages) {
  return {
    smart: messages.smart,
    colors: messages.cosmic.colors,
    mantra: messages.cosmic.mantra,
    mantraTask: messages.tasks.mantra.name,
    badges: Object.fromEntries(Object.entries(messages.badges).map(([id, b]) => [id, { name: b.name }])),
  }
}

export function pickMessages(messages, namespaces) {
  const out = {}
  for (const ns of namespaces) {
    if (ns === 'status') out.status = statusMessages(messages)
    else if (messages[ns] !== undefined) out[ns] = messages[ns]
  }
  return out
}
