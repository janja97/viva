import { purgeCache } from '@netlify/cache'

// Briše iz Netlifyjevog keša javne stranice koje je promijenila izmjena u adminu (oznake u CACHE_TAGS,
// shared/utils/cacheTags.ts). Stranice su inače u kešu tjedan dana, pa ova ruta drži web točnim, a server gotovo
// nezaposlenim. Netlify sam daje token (NETLIFY_PURGE_API_TOKEN) funkcijama, pa ključ nije potreban.
// Lokalno (npm run dev) keša nema, pa se brisanje samo preskače.
// Tajni ključ ovdje služi samo za provjeru uloge (requireRole), baza se ne mijenja.
type Body = { scope?: 'products' | 'all' | 'blog'; productIds?: unknown }

const MAX_PRODUCT_TAGS = 100

export default defineEventHandler(async (event) => {
  await requireRole(event, ['super_admin', 'admin'])

  const body = await readBody<Body>(event).catch(() => ({} as Body))
  const productIds = Array.isArray(body.productIds)
    ? body.productIds.filter((id): id is string => typeof id === 'string' && /^[0-9a-f-]{36}$/i.test(id))
    : []

  // Puno proizvoda odjednom (skupne radnje) briše sve, jer bi popis oznaka bio predug.
  const tags = body.scope === 'products' && productIds.length && productIds.length <= MAX_PRODUCT_TAGS
    ? [CACHE_TAGS.listings, ...productIds.map(productCacheTag)]
    : body.scope === 'blog'
      ? [CACHE_TAGS.blog, CACHE_TAGS.listings]
      : [CACHE_TAGS.all]

  try {
    await purgeCache({ tags })
  } catch (error) {
    // Bez Netlifyjevog okruženja (lokalno) ili kod prečestog brisanja (429) web i dalje radi,
    // a stranice se osvježe najkasnije kad keš istekne.
    console.error(error)
    return { purged: false }
  }
  return { purged: true }
})
