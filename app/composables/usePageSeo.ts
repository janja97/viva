interface PageSeo {
  title: string
  description?: string
  image?: string
  imageAlt?: string
  // Vrsta za Open Graph: proizvod, članak ili obična stranica.
  type?: 'website' | 'product' | 'article'
  // Samo za proizvod: cijena za Facebook i Pinterest (product:price).
  price?: { amount: number; currency: string }
  noindex?: boolean
  // Putanja koja je canonical umjesto ove (npr. glavna boja proizvoda za sve njegove boje).
  canonicalPath?: string
}

// Svaka stranica poziva ovo kako bi imala naslov, opis, canonical i Open Graph.
// Bez vlastite slike, link podijeljen na mrežama prikazuje logo.
// Netlifyjev pregled grane (previewDeploy) nikad ne ide u Google, jer bi bio duplikat prave trgovine.
export function usePageSeo({ title, description, image, imageAlt, type = 'website', price, noindex = false, canonicalPath }: PageSeo) {
  const { siteName, siteUrl, previewDeploy } = useRuntimeConfig().public
  const origin = (siteUrl || useRequestURL().origin).replace(/\/$/, '')
  const route = useRoute()
  // Ostali parametri (filtri, poredak) ne ulaze u canonical, ali stranica popisa ulazi,
  // inače Google ne bi indeksirao proizvode s druge i daljnjih stranica.
  // Računa se iznova jer popis mijenja stranicu bez novog učitavanja.
  const pageNumber = computed(() => Math.floor(Number(route.query.stranica)) || 1)
  const url = computed(() => canonicalPath
    ? `${origin}${canonicalPath}`
    : `${origin}${route.path}${pageNumber.value > 1 ? `?stranica=${pageNumber.value}` : ''}`)
  // Druga i daljnje stranice popisa imaju svoj naslov, da Google ne vidi isti naslov na više adresa.
  const listTitle = computed(() => (pageNumber.value > 1 ? `${title} - stranica ${pageNumber.value}` : title))
  const hidden = noindex || Boolean(previewDeploy)

  useSeoMeta({
    title: listTitle,
    description,
    robots: hidden ? 'noindex, nofollow' : 'index, follow, max-image-preview:large',
    ogTitle: title,
    ogDescription: description,
    ogImage: image ?? `${origin}/logo/og-image.png`,
    ogImageAlt: imageAlt ?? title,
    ogType: type === 'product' ? 'website' : type,
    ogUrl: url,
    ogSiteName: siteName,
    ogLocale: 'hr_BA',
    twitterCard: 'summary_large_image',
  })

  useHead({
    link: [{ rel: 'canonical', href: url }],
    // Open Graph za proizvod (og:type product i cijena). useSeoMeta ne poznaje product:*, pa idu ovako.
    meta: type === 'product'
      ? [
          { key: 'og:type', property: 'og:type', content: 'product' },
          ...(price
            ? [
                { property: 'product:price:amount', content: price.amount.toFixed(2) },
                { property: 'product:price:currency', content: price.currency },
              ]
            : []),
        ]
      : [],
  })
}
