// Admin se ne blokira ovdje: Google mora moći pročitati njegov noindex.
// Netlifyjev pregled grane (previewDeploy) je duplikat prave trgovine, pa ga Google ne smije pretraživati.
// /api/ nisu stranice, a košarica, lista želja i pretraga imaju vlastiti noindex.
// Roboti koji trgovini ne donose kupce, a svaki njihov posjet stranici troši Netlifyjev mjesečni limit poziva:
// SEO alati (podaci za tuđe analize) i masovni skupljači teksta (Bytespider, CCBot, Meta, Amazon).
// Google, Bing, GPTBot, ClaudeBot i AI pretrage ostaju dopušteni, da asistenti znaju za trgovinu (llms.txt).
const BLOCKED_BOTS = [
  'AhrefsBot', 'SemrushBot', 'MJ12bot', 'DotBot', 'PetalBot', 'BLEXBot', 'DataForSeoBot', 'SeekportBot', 'serpstatbot', 'Barkrowler',
  'Bytespider', 'CCBot', 'meta-externalagent', 'Amazonbot', 'Diffbot', 'ImagesiftBot', 'omgili',
]

export default defineEventHandler((event) => {
  const { siteUrl, previewDeploy } = useRuntimeConfig(event).public
  const origin = (siteUrl || getRequestURL(event).origin).replace(/\/$/, '')

  setResponseHeader(event, 'Content-Type', 'text/plain; charset=utf-8')
  if (previewDeploy) return 'User-agent: *\nDisallow: /\n'
  return `${BLOCKED_BOTS.map((bot) => `User-agent: ${bot}`).join('\n')}
Disallow: /

User-agent: *
Allow: /
Disallow: /api/

Sitemap: ${origin}/sitemap.xml
`
})
