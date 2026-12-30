<script setup lang="ts">
import { COLOR_PICKER, COMPLETE_LOOK, CURRENCY_CODE, DRESS_LENGTHS, HEEL_HEIGHTS, PRODUCT_PATH } from '~/config/products'
import { DELIVERY, EXCHANGE, STORE } from '~/config/store'

// Svaka boja ima svoj URL, pa se stranica učitava iznova pri promjeni boje.
// Arhivirani proizvod trajno vodi na svoju kategoriju (middleware archived-product, migracija 0036).
definePageMeta({ key: (route) => route.fullPath, middleware: 'archived-product' })

const route = useRoute()
const slug = route.params.slug as string
const { fetchProduct, fetchCards } = useShop()
const { siteUrl } = useRuntimeConfig().public
const origin = (siteUrl || useRequestURL().origin).replace(/\/$/, '')

const storeSettings = useStoreSettings()
// Proizvod je već pokrenuo middleware archived-product, a kategorije dijelimo s izbornikom (site-categories),
// pa se ništa od toga ne čeka jedno za drugim.
const prefetched = takeProductPrefetch(slug)
const [{ data }, { data: allCategories }] = await Promise.all([
  useAsyncData(`product-${slug}`, () => prefetched ?? fetchProduct(slug)),
  useSiteCategories(),
])

if (!data.value) {
  throw createError({ statusCode: 404, message: 'Proizvod nije pronađen', fatal: true })
}

const { product, colors, color } = data.value
const category = product.categories
// Nadređene kategorije glavne kategorije proizvoda, za putanju.
const parents = categoryPath(allCategories.value ?? [], product.category_id).slice(0, -1)

const soldOut = color.sizes.every((size) => size.quantity === 0)

// Sličice boja (ProductColorPicker): glavna slika svake boje. Prelazak mišem preko sličice
// privremeno pokazuje tu boju u galeriji, a odlazak vraća odabranu.
const colorChoices = colors.map((item) => ({
  id: item.id,
  name: item.name,
  slug: item.slug,
  hex: item.hex,
  image: item.images[0]?.url ?? null,
  soldOut: item.sizes.every((size) => size.quantity === 0),
}))
// '3 boje', '5 boja', '21 boja' (hrvatska množina).
const colorCountLabel = (() => {
  const count = colorChoices.length
  const fewForm = count % 10 >= 2 && count % 10 <= 4 && (count % 100 < 12 || count % 100 > 14)
  return `${count} ${fewForm ? 'boje' : 'boja'}`
})()
const previewColorId = ref<string | null>(null)
const previewColor = computed(() => colors.find((item) => item.id === previewColorId.value && item.id !== color.id && item.images.length))
const galleryImages = computed(() => previewColor.value?.images ?? color.images)

const regularPrice = Number(product.price)
const isOnSale = product.sale_price !== null && product.sale_price !== undefined
const currentPrice = isOnSale ? Number(product.sale_price) : regularPrice

const dressLength = DRESS_LENGTHS.find((item) => item.value === product.dress_length)?.label
const heelHeight = HEEL_HEIGHTS.find((item) => item.value === product.heel_height)?.label

// "Kompletirajte izgled": proizvodi iz kategorija koje idu uz ovu (COMPLETE_LOOK), naizmjence po kategoriji.
// Bez pravila, ili ako tamo nema proizvoda, najnoviji proizvodi.
// "Slični modeli": najnoviji iz iste kategorije, bez ovog proizvoda. Daju poveznice na srodne proizvode,
// pa Google do njih dolazi i bez listanja dugih popisa kategorija.
// Oba se učitavaju istodobno, a greška ne smije srušiti stranicu.
function withoutError<T>(promise: Promise<T[]>) {
  return promise.catch((error) => {
    console.error(error)
    return [] as T[]
  })
}
const isOtherProduct = (card: { colors: { id: string }[] }) => !card.colors.some((item) => item.id === color.id)

const [{ data: related }, { data: similar }] = await Promise.all([
  useAsyncData(`related-${slug}`, () => withoutError(completeLook())),
  useAsyncData(`similar-${slug}`, () => withoutError(similarModels())),
])

async function similarModels() {
  const { cards } = await fetchCards({ pageSize: 10, categoryIds: [product.category_id] })
  return cards.filter(isOtherProduct).slice(0, 8)
}

async function completeLook() {
  const categories = allCategories.value ?? []
  const path = categoryPath(categories, product.category_id)
  const rule = [...path].reverse().map((item) => COMPLETE_LOOK[item.slug]).find(Boolean) ?? []
  const groups = await Promise.all(rule.map(async (ruleSlug) => {
    const target = categories.find((item) => item.slug === ruleSlug)
    if (!target) return []
    return (await fetchCards({ pageSize: 4, categoryIds: [target.id, ...descendantIds(categories, target.id)] })).cards
  }))
  const isOther = isOtherProduct
  // Jedna kartica iz svake kategorije redom, pa sljedeća.
  const mixed = Array.from({ length: 4 }, (_, index) => groups.map((group) => group[index]))
    .flat()
    .filter((card): card is NonNullable<typeof card> => Boolean(card) && isOther(card!))
  if (mixed.length >= 2) return mixed.slice(0, 4)
  const { cards } = await fetchCards({ pageSize: 8 })
  return cards.filter(isOther).slice(0, 4)
}

const storeName = useRuntimeConfig().public.siteName

// Tekst za proizvod bez vlastitog opisa (stvarni podaci i pravila kupnje), da stranica nije samo naziv i cijena.
function fallbackTextFor(item: (typeof colors)[number]) {
  return productFallbackText({
    name: product.name,
    colorName: item.name,
    categoryName: category.name,
    storeOnly: product.store_only,
    dressLength: product.dress_length,
    heelHeight: product.heel_height,
    sizesInStock: item.sizes.filter((size) => size.quantity > 0).map((size) => size.size),
    storeName,
  })
}
const ownDescription = product.description?.trim() ?? ''
const fallbackText = ownDescription ? '' : fallbackTextFor(color)

const seoInput = {
  name: product.name,
  colorName: color.name,
  categoryName: category.name,
  description: product.description ?? '',
  price: String(currentPrice),
  storeOnly: product.store_only,
  metaTitle: product.meta_title ?? '',
  metaDescription: product.meta_description ?? '',
  sku: product.sku,
  dressLength: product.dress_length,
  heelHeight: product.heel_height,
}
const title = productSeoTitle(seoInput)
const description = productSeoDescription(seoInput)
const url = `${origin}${PRODUCT_PATH}/${color.slug}`
// Sve boje istog proizvoda imaju canonical na glavnu boju (mainColor, isto u sitemapu i feedu).
const canonicalPath = `${PRODUCT_PATH}/${(mainColor(colors) ?? color).slug}`

usePageSeo({
  title,
  description,
  image: color.images[0]?.url,
  imageAlt: color.images[0]?.alt || `${product.name} ${color.name}`,
  type: 'product',
  canonicalPath,
  price: { amount: currentPrice, currency: CURRENCY_CODE },
})

// Pregled se bilježi samo u pregledniku, pa Google i drugi roboti ne ulaze u brojke (migracija 0041).
const { track } = useProductTracking()
onMounted(() => track(color.id, 'view'))

// Poštarina u JSON-LD-u dolazi iz postavki trgovine.
await storeSettings.ready()

type ProductColor = (typeof colors)[number]

function availability(item: ProductColor) {
  if (item.sizes.every((size) => size.quantity === 0)) return 'https://schema.org/OutOfStock'
  return product.store_only ? 'https://schema.org/InStoreOnly' : 'https://schema.org/InStock'
}

// Model je ProductGroup, a svaka boja (sa svojim URL-om) njegova varijanta, po Googleovom pravilu za varijante na više stranica.
// Svaka stranica boje nosi cijelu grupu; Google iz url-a zna koja je varijanta ova stranica. Boje bez slike se preskaču.
const variants = colors.filter((item) => item.id === color.id || item.images.length)
const groupId = productGroupJsonLdId(product.sku, product.id)
// Proizvodi nemaju vlastitu marku, pa je marka naziv trgovine (isto kao brand u Merchant feedu).
// Interni brend iz product_internal se nikad ne šalje.
const brand = { '@type': 'Brand', name: useRuntimeConfig().public.siteName }

function variantJsonLd(item: ProductColor) {
  const variantUrl = `${origin}${PRODUCT_PATH}/${item.slug}`
  const inStock = item.sizes.filter((size) => size.quantity > 0).map((size) => size.size)
  return {
    '@type': 'Product',
    '@id': `${variantUrl}#product`,
    name: `${product.name} ${item.name}`,
    // Google svaku boju čita kao zaseban proizvod, pa opis grupe nije dovoljan. Isti tekst kupac vidi na stranici te boje.
    description: ownDescription || fallbackTextFor(item),
    brand,
    color: item.base_color ?? item.name,
    // Veličine koje su na stanju (Google ih koristi kod varijanti odjeće i obuće).
    ...(inStock.length && { size: inStock }),
    image: item.images.map((image) => image.url),
    url: variantUrl,
    inProductGroupWithID: groupId,
    offers: offerJsonLd(item, variantUrl),
  }
}

function offerJsonLd(item: ProductColor, offerUrl: string) {
  return {
    '@type': 'Offer',
    url: offerUrl,
    price: currentPrice.toFixed(2),
    priceCurrency: CURRENCY_CODE,
    availability: availability(item),
    itemCondition: 'https://schema.org/NewCondition',
    seller: { '@type': 'ClothingStore', '@id': storeJsonLdId(origin), name: useRuntimeConfig().public.siteName },
    // Poštarina po istom pravilu kao u košarici. Proizvod samo za poslovnice se ne šalje.
    ...(!product.store_only && {
      shippingDetails: {
        '@type': 'OfferShippingDetails',
        shippingRate: { '@type': 'MonetaryAmount', value: storeSettings.shippingFor(currentPrice).toFixed(2), currency: CURRENCY_CODE },
        shippingDestination: { '@type': 'DefinedRegion', addressCountry: DELIVERY.countryCode },
        // Priprema + put kurirom daju ukupno DELIVERY.minDays do DELIVERY.maxDays dana.
        deliveryTime: {
          '@type': 'ShippingDeliveryTime',
          handlingTime: { '@type': 'QuantitativeValue', minValue: DELIVERY.handlingDays, maxValue: DELIVERY.handlingDays, unitCode: 'DAY' },
          transitTime: {
            '@type': 'QuantitativeValue',
            minValue: DELIVERY.minDays - DELIVERY.handlingDays,
            maxValue: DELIVERY.maxDays - DELIVERY.handlingDays,
            unitCode: 'DAY',
          },
        },
      },
      // Samo zamjena (bez povrata novca), u roku od EXCHANGE.days dana, u trgovini i besplatno.
      hasMerchantReturnPolicy: {
        '@type': 'MerchantReturnPolicy',
        applicableCountry: DELIVERY.countryCode,
        returnPolicyCategory: 'https://schema.org/MerchantReturnFiniteReturnWindow',
        merchantReturnDays: EXCHANGE.days,
        refundType: 'https://schema.org/ExchangeRefund',
        returnMethod: EXCHANGE.inStoreOnly ? 'https://schema.org/ReturnInStore' : 'https://schema.org/ReturnByMail',
        returnFees: EXCHANGE.free ? 'https://schema.org/FreeReturn' : 'https://schema.org/ReturnFeesCustomerResponsibility',
      },
    }),
  }
}

useHead({
  script: [
    {
      type: 'application/ld+json',
      innerHTML: JSON.stringify({
        '@context': 'https://schema.org',
        '@type': 'ProductGroup',
        name: product.name,
        // Sve boje istog proizvoda dijele šifru, pa Google zna da su varijante jednog modela.
        productGroupID: groupId,
        brand,
        category: category.name,
        description,
        ...(product.material && { material: product.material }),
        // Ponuda je samo za žene (isto kao gender u Merchant feedu).
        audience: { '@type': 'PeopleAudience', suggestedGender: 'female' },
        variesBy: ['https://schema.org/color'],
        hasVariant: variants.map(variantJsonLd),
      }),
    },
    {
      type: 'application/ld+json',
      innerHTML: JSON.stringify(breadcrumbJsonLd([
        { name: 'Početna', url: `${origin}/` },
        { name: 'Kolekcija', url: `${origin}/proizvodi` },
        ...parents.map((item) => ({ name: item.name, url: `${origin}/kategorija/${item.slug}` })),
        { name: category.name, url: `${origin}/kategorija/${category.slug}` },
        { name: `${product.name} ${color.name}`, url },
      ])),
    },
  ],
})
</script>

<template>
  <div class="mx-auto max-w-7xl px-4 pt-2 sm:px-6 lg:px-8">
    <SiteBreadcrumbs
      class="mb-4"
      :items="[
        { label: 'Početna', to: '/' },
        { label: 'Kolekcija', to: '/proizvodi' },
        ...parents.map((item) => ({ label: item.name, to: `/kategorija/${item.slug}` })),
        { label: category.name, to: `/kategorija/${category.slug}` },
        { label: `${product.name} ${color.name}` },
      ]"
    />

    <article class="grid grid-cols-[minmax(0,1fr)] gap-10 pb-20 md:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:gap-20">
      <ProductGallery :images="galleryImages" />

      <div class="md:sticky md:top-28 md:self-start">
        <p class="text-xs font-medium uppercase tracking-[0.24em] text-gold">{{ category.name }}</p>
        <h1 class="mt-3 font-display text-5xl font-normal leading-[1.1] lg:text-6xl">
          {{ product.name }} <span class="text-muted">{{ color.name.toLowerCase() }}</span>
        </h1>
        <p class="mt-3 flex flex-wrap items-baseline gap-x-3">
          <span class="text-2xl font-medium text-gold">{{ formatPrice(currentPrice) }}</span>
          <del v-if="isOnSale" class="text-muted">{{ formatPrice(regularPrice) }}</del>
        </p>
        <p class="mt-1 text-sm text-muted">Šifra: {{ product.sku }}</p>
        <div v-if="product.description" class="mt-5 whitespace-pre-line font-light leading-relaxed text-muted">{{ product.description }}</div>
        <p v-else-if="fallbackText" class="mt-5 font-light leading-relaxed text-muted">{{ fallbackText }}</p>

        <div class="mt-7">
          <p class="text-xs font-medium uppercase tracking-[0.2em]">
            Boja: <span class="font-normal text-muted">{{ previewColor?.name ?? color.name }}</span>
            <span v-if="colorChoices.length > 1" class="ml-1 font-normal normal-case tracking-normal text-muted">· {{ colorCountLabel }}</span>
          </p>
          <!-- Sličice boja (COLOR_PICKER u config/products.ts; 'swatches' vraća stare okrugle uzorke ispod). -->
          <ProductColorPicker
            v-if="COLOR_PICKER === 'images' && colorChoices.length > 1"
            class="mt-3"
            :colors="colorChoices"
            :current-id="color.id"
            @preview="previewColorId = $event"
          />
          <ul v-else-if="COLOR_PICKER === 'swatches'" class="mt-3 flex flex-wrap gap-2">
            <li v-for="item in colors" :key="item.id">
              <NuxtLink
                :to="`${PRODUCT_PATH}/${item.slug}`"
                :aria-label="`Boja: ${item.name}`"
                :aria-current="item.id === color.id ? 'page' : undefined"
                class="flex size-11 items-center justify-center rounded-full border"
                :class="item.id === color.id ? 'border-ink' : 'border-transparent hover:border-line'"
              >
                <ColorSwatch class="size-9" :name="item.name" :hex="item.hex" />
              </NuxtLink>
            </li>
          </ul>
        </div>

        <ProductPurchase :color-id="color.id" :sizes="color.sizes" :store-only="product.store_only" :image="color.images[0]?.url ?? null" />
        <ProductAskButtons :product-name="product.name" :color-name="color.name" :sku="product.sku" :url="url" />

        <ul class="mt-7 space-y-2 border-y border-line py-4 text-sm text-muted">
          <li>Dostupno u butiku · {{ STORE.mall }}, {{ STORE.city }}</li>
          <template v-if="!product.store_only">
            <li>
              <NuxtLink to="/dostava" class="hover:text-ink hover:underline">Dostava po BiH za {{ DELIVERY.minDays }} do {{ DELIVERY.maxDays }} dana · plaćanje pouzećem</NuxtLink>
            </li>
            <li>
              <NuxtLink to="/povrat-i-zamjena" class="hover:text-ink hover:underline">Zamjena u roku od {{ EXCHANGE.days }} dana</NuxtLink>
            </li>
          </template>
          <li v-if="dressLength">Duljina: {{ dressLength }}</li>
          <li v-if="heelHeight">Peta: {{ heelHeight }}</li>
        </ul>

        <div class="divide-y divide-line border-b border-line">
          <details v-if="product.material" class="group">
            <summary class="flex min-h-13 cursor-pointer items-center text-xs font-medium uppercase tracking-[0.2em]">Materijal</summary>
            <p class="whitespace-pre-line pb-4 text-sm text-muted">{{ product.material }}</p>
          </details>
          <details v-if="product.care">
            <summary class="flex min-h-13 cursor-pointer items-center text-xs font-medium uppercase tracking-[0.2em]">Održavanje</summary>
            <p class="whitespace-pre-line pb-4 text-sm text-muted">{{ product.care }}</p>
          </details>
          <details v-if="product.size_guide">
            <summary class="flex min-h-13 cursor-pointer items-center text-xs font-medium uppercase tracking-[0.2em]">Kroj i mjere</summary>
            <p class="whitespace-pre-line pb-4 text-sm text-muted">{{ product.size_guide }}</p>
          </details>
        </div>
      </div>
    </article>

    <section v-if="similar?.length" class="pb-20">
      <SectionHeading :title="`Slični modeli: ${category.name.toLowerCase()}`" />
      <ProductGrid :cards="similar" />
    </section>

    <section v-if="related?.length" class="pb-20">
      <SectionHeading title="Kompletirajte izgled" />
      <ProductGrid :cards="related" />
    </section>
  </div>
</template>
