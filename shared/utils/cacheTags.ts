// Oznake stranica u Netlifyjevom kešu (zaglavlje Netlify-Cache-Tag). Izmjena u adminu briše samo stranice
// sa svojom oznakom (server/api/admin/cache-purge.post.ts, useCachePurge):
// - all: svaka keširana stranica (podnožje ima kontakt i radno vrijeme iz postavki);
// - listings: naslovna, popisi, kategorije, akcija, sitemap, Merchant feed i llms.txt;
// - blog: blog i članci;
// - product-<id>: sve boje jednog proizvoda.
export const CACHE_TAGS = {
  all: 'shop',
  listings: 'listings',
  blog: 'blog',
} as const

export const productCacheTag = (productId: string) => `product-${productId}`
