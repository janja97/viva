import type { NuxtApp } from '#app'

type ProductResult = Awaited<ReturnType<ReturnType<typeof useShop>['fetchProduct']>>
type Prefetch = { slug: string; promise: Promise<ProductResult> }

const prefetches = new WeakMap<NuxtApp, Prefetch>()

// Middleware archived-product pokreće dohvat proizvoda istovremeno s provjerom arhive,
// a stranica proizvoda ga preuzima, pa se ta dva upita ne čekaju jedan za drugim (brža stranica za kupce i Google).
export function prefetchProduct(slug: string) {
  const promise = useShop().fetchProduct(slug)
  // Grešku obrađuje stranica kad preuzme dohvat; ovdje se samo sprječava "unhandled rejection".
  promise.catch(() => {})
  prefetches.set(useNuxtApp(), { slug, promise })
}

// Preuzima pokrenuti dohvat samo jednom i samo za isti slug.
export function takeProductPrefetch(slug: string) {
  const nuxtApp = useNuxtApp()
  const entry = prefetches.get(nuxtApp)
  prefetches.delete(nuxtApp)
  return entry?.slug === slug ? entry.promise : undefined
}
