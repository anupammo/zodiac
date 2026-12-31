// Search engines and link previews (middleware.js sends them from an old address to the canonical
// one). Matched by name, or by the two shapes crawlers use and phone browsers never do: a
// "<name>bot/<version>" token, or "(compatible; <name>bot…". A bare "bot" inside a word is not
// enough: phone models such as "CUBOT KINGKONG 5 Pro" carry it (tests/unit/crawler.test.mjs).
// WhatsApp's link preview sends a bare "WhatsApp/2.x" (its in-app browser sends a Mozilla/…
// string and is not matched).
const NAMES = [
  'googlebot', 'google-inspectiontool', 'googleother', 'storebot-google', 'mediapartners-google', 'adsbot-google',
  'feedfetcher-google', 'apis-google', 'bingbot', 'bingpreview', 'msnbot', 'adidxbot', 'applebot', 'duckduckbot',
  'yandex(?:bot|images|mobilebot)', 'baiduspider', 'slurp', 'petalbot', 'seznambot', 'sogou', 'exabot', 'yeti',
  'facebookexternalhit', 'facebookcatalog', 'facebot', 'meta-externalagent', 'twitterbot', 'linkedinbot', 'slackbot',
  'slack-imgproxy', 'discordbot', 'telegrambot', 'pinterestbot', 'redditbot', 'skypeuripreview', 'embedly',
  'quora link preview', 'vkshare', 'tumblr', 'ahrefsbot', 'semrushbot', 'mj12bot', 'dotbot', 'gptbot',
  'chatgpt-user', 'oai-searchbot', 'claudebot', 'perplexitybot', 'amazonbot', 'bytespider', 'ia_archiver',
]
export const CRAWLER = new RegExp(
  `(?:^|[^a-z0-9])(?:${NAMES.join('|')})(?:[^a-z0-9]|$)` +
  '|\\b[a-z0-9_-]*(?:bot|spider|crawler)\\/\\d' +
  '|\\(compatible;\\s*[^;)]*(?:bot|spider|crawler)\\b' +
  '|^whatsapp\\/',
  'i',
)

/** True for a search engine or link-preview fetcher's User-Agent. */
export const isCrawler = (ua) => CRAWLER.test(String(ua || ''))
