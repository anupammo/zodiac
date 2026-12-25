// Message namespaces sent to the browser with every page (app/[locale]/layout.js).
// Server components read every namespace on the server and need none of these;
// client components ('use client', and anything they import) read only these.
// meta, home, signs, sign, offline, pwa and explore are server-only, so they stay off the wire.
//
// When a client component starts using a new namespace, add it here. Check with:
//   grep -rhoE "useTranslations\('[^']+'\)" components app lib | sort -u
// A namespace missing here shows as MISSING_MESSAGE in the console and its keys
// render as "namespace.key".
export const CLIENT_NAMESPACES = [
  'account', 'app', 'astro', 'badges', 'breadcrumb', 'common', 'compatibility', 'cosmic', 'dates',
  'eclipse', 'errors', 'familySync', 'feedback', 'finder', 'footer', 'growth', 'horoscope', 'install',
  'kit', 'nav', 'notFound', 'plans', 'pushAsk', 'ranks', 'regional', 'reminders', 'share', 'shareCard', 'smart', 'tasks',
  'terms', 'update', 'whatsapp',
]

export function pickMessages(messages, namespaces = CLIENT_NAMESPACES) {
  const out = {}
  for (const ns of namespaces) if (messages[ns] !== undefined) out[ns] = messages[ns]
  return out
}
