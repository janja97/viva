// Admin se ne blokira ovdje: Google mora moći pročitati njegov noindex.
// Netlifyjev pregled grane (previewDeploy) je duplikat prave trgovine, pa ga Google ne smije pretraživati.
// /api/ nisu stranice, a košarica, lista želja i pretraga imaju vlastiti noindex.
// Roboti koji trgovini ne donose kupce, a svaki njihov posjet stranici troši Netlifyjev mjesečni limit poziva:
// SEO alati (podaci za tuđe analize) i masovni skupljači teksta (Bytespider, CCBot, Amazon).
const BLOCKED_BOTS = [
  'AhrefsBot', 'SemrushBot', 'MJ12bot', 'DotBot', 'PetalBot', 'BLEXBot', 'DataForSeoBot', 'SeekportBot', 'serpstatbot', 'Barkrowler',
  'Bytespider', 'CCBot', 'Amazonbot', 'Diffbot', 'ImagesiftBot', 'omgili',
]

// AI asistenti smiju čitati sve što vidi i kupac, da mogu preporučiti trgovinu (ChatGPT, Claude, Perplexity, Gemini, Copilot, Meta AI, Apple),
// ali ne admin, osobne stranice (košarica, lista želja, odjava) ni /api/. Robot s vlastitom skupinom ne čita pravila za "*", pa su ovdje sva.
// robots.txt je samo uputa. Podatke stvarno čuvaju prijava i RLS u bazi.
const AI_BOTS = [
  'GPTBot', 'OAI-SearchBot', 'ChatGPT-User', 'ClaudeBot', 'Claude-SearchBot', 'Claude-User', 'PerplexityBot', 'Perplexity-User',
  'Google-Extended', 'Applebot-Extended', 'meta-externalagent', 'meta-externalfetcher', 'MistralAI-User', 'DuckAssistBot',
]
const AI_PRIVATE_PATHS = ['/api/', '/admin', '/kosarica', '/lista-zelja', '/odjava', '/pretraga']

export default defineEventHandler((event) => {
  const { siteUrl, previewDeploy } = useRuntimeConfig(event).public
  const origin = (siteUrl || getRequestURL(event).origin).replace(/\/$/, '')

  setResponseHeader(event, 'Content-Type', 'text/plain; charset=utf-8')
  if (previewDeploy) return 'User-agent: *\nDisallow: /\n'
  return `${BLOCKED_BOTS.map((bot) => `User-agent: ${bot}`).join('\n')}
Disallow: /

${AI_BOTS.map((bot) => `User-agent: ${bot}`).join('\n')}
Allow: /
${AI_PRIVATE_PATHS.map((path) => `Disallow: ${path}`).join('\n')}

User-agent: *
Allow: /
Disallow: /api/

Sitemap: ${origin}/sitemap.xml
`
})
