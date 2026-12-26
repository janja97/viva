// Nakon spremanja u adminu briše iz Netlifyjevog keša javne stranice koje je izmjena promijenila
// (server/api/admin/cache-purge.post.ts, oznake u shared/utils/cacheTags.ts). Javne stranice su inače
// u kešu tjedan dana, kako server ne bi trošio mjesečni limit poziva.
// Nikad ne zaustavlja spremanje: greška se samo zapiše, a stranica se osvježi kad keš istekne.
export function useCachePurge() {
  const supabase = useSupabase()

  async function purge(body: { scope: 'products' | 'all' | 'blog'; productIds?: string[] }) {
    try {
      const { data } = await supabase.auth.getSession()
      const token = data.session?.access_token
      if (!token) return
      await $fetch('/api/admin/cache-purge', { method: 'POST', headers: { Authorization: `Bearer ${token}` }, body })
    } catch (error) {
      console.error(error)
    }
  }

  return {
    // Proizvod (sve njegove boje), naslovna, popisi, kategorije, sitemap i feed.
    purgeProducts: (productIds: string[]) => purge({ scope: 'products', productIds }),
    // Sve keširane stranice: kategorije, kampanje, postavke (podnožje), akcijske stranice, skupne radnje.
    purgeAll: () => purge({ scope: 'all' }),
    // Blog, popisi i sitemap.
    purgeBlog: () => purge({ scope: 'blog' }),
  }
}
