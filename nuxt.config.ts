import tailwindcss from '@tailwindcss/vite'
import { CACHE_TAGS } from './shared/utils/cacheTags'

// Netlify pri izgradnji postavlja CONTEXT: production, deploy-preview ili branch-deploy. Projekt nema Node tipove.
const NETLIFY_CONTEXT = (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env.CONTEXT ?? ''

// Stari slug kategorije > novi (Search Console javlja 404 za stare adrese).
const OLD_CATEGORY_REDIRECTS: Record<string, string> = {
  'svecano': 'svecane-haljine',
  'elegantne-haljine': 'svecane-haljine',
  'vecernje-haljine': 'svecane-haljine',
  'lagane-haljine': 'lezerne-haljine',
  'poslovno': 'lezerne-haljine',
  'kompleti-i-sakoi': 'zenska-odijela',
  'odijela': 'zenska-odijela',
  'cipele': 'obuca',
  'sandale-na-petu': 'obuca',
  'torbice-pisma': 'torbice',
}

// Parametri adrese koji mijenjaju javnu stranicu: stranica popisa i filtri (useShopFilters, usePromoFilters).
// Netlify po zadanom kešira svaku adresu s drukčijim parametrima zasebno, pa bi fbclid (Instagram, Facebook),
// gclid i srsltid (Google), utm_* i _b (payload) svaki put pokretali server. Ovako ih keš zanemaruje.
const CACHE_VARY = 'query=stranica|boja|velicina|od|do|poredaj|snizeno|dostupno|duljina|peta|kategorija|popust'
// Oznake za brisanje iz keša nakon izmjene u adminu (shared/utils/cacheTags.ts, server/api/admin/cache-purge.post.ts).
// Stranica proizvoda sama dodaje oznaku svog proizvoda (pages/proizvod/[slug].vue).
const cached = (seconds: number, tags: string[] = []) => ({
  isr: seconds,
  headers: { 'Netlify-Vary': CACHE_VARY, 'Netlify-Cache-Tag': [CACHE_TAGS.all, ...tags].join(',') },
})
const DAY = 86400
const WEEK = 7 * DAY

export default defineNuxtConfig({
  compatibilityDate: '2026-11-01',
  devtools: { enabled: false },
  // Samo za `npm run dev`. Bez zadane adrese Nuxt 4.6 daje `{}`, a @nuxt/cli 4.0 tada pada
  // ("options.hostname.toLowerCase is not a function").
  devServer: { host: 'localhost' },
  css: ['~/assets/css/main.css'],
  // Komponente se zovu samo po imenu datoteke, bez prefiksa mape.
  components: [{ path: '~/components', pathPrefix: false }],
  vite: {
    plugins: [tailwindcss()],
    // Unaprijed spojeni paketi, da razvojni server ne učitava stranicu ponovno kad ih prvi put otkrije.
    optimizeDeps: {
      include: ['@lucide/vue', '@supabase/supabase-js'],
    },
  },
  app: {
    head: {
      htmlAttrs: { lang: 'hr-BA' },
      link: [
        { rel: 'icon', href: '/favicon.ico', sizes: '32x32 48x48' },
        { rel: 'icon', type: 'image/png', sizes: '48x48', href: '/favicon-48x48.png' },
        { rel: 'icon', type: 'image/png', sizes: '192x192', href: '/favicon-192x192.png' },
        { rel: 'apple-touch-icon', href: '/apple-touch-icon.png' },
        { rel: 'manifest', href: '/site.webmanifest' },
      ],
      meta: [{ name: 'theme-color', content: '#1c1915' }],
    },
  },
  runtimeConfig: {
    // Samo na serveru. Nikad ga ne premještaj u `public`.
    supabaseSecretKey: '',
    // Slanje e-maila s kodom za newsletter (Resend). Također samo na serveru.
    resendApiKey: '',
    newsletterFrom: '',
    public: {
      supabaseUrl: '',
      supabasePublishableKey: '',
      siteUrl: '',
      siteName: 'Boutique Viva',
      // Netlifyjev pregled grane ili PR-a (ne produkcija): stranice tada imaju noindex, a robots.txt zabranjuje sve.
      // Netlify sam postavlja CONTEXT pri izgradnji.
      previewDeploy: ['branch-deploy', 'deploy-preview'].includes(NETLIFY_CONTEXT),
    },
  },
  // Keširanje javnih stranica na Netlifyjevom CDN-u (cached(sekunde, oznake)). Kupac dobiva gotovu stranicu odmah.
  // Besplatni Netlify ima 125.000 poziva servera mjesečno (prosinac 2026. prekoračeno), a svako slaganje
  // stranice je jedan poziv. Zato je stranica u kešu tjedan dana i ne slaže se ponovno dok je nešto ne promijeni:
  // spremanje u adminu briše samo pogođene stranice (useCachePurge), a deploy briše sav keš.
  // Keš razlikuje samo parametre koje stranica koristi (CACHE_VARY).
  // Košarica, lista želja, pretraga, odjava, /api i admin se ne keširaju, jer ovise o kupcu.
  // Prijava člana tima odlučuje se u pregledniku, pa keš ne miješa kupce i tim.
  routeRules: {
    // Admin radi samo u pregledniku i ne smije u Google.
    '/admin/**': {
      ssr: false,
      headers: { 'X-Robots-Tag': 'noindex, nofollow' },
    },
    // Proizvodi, cijene i zalihe: do izmjene u adminu, a najviše tjedan dana (košarica i narudžba provjeravaju
    // zalihu i cijenu uživo). Kampanja koja počne ili završi sama, po datumu, vidi se tek nakon "Osvježi web"
    // u Postavkama ili nakon tjedan dana, jer se tada ništa ne sprema u adminu.
    '/': cached(WEEK, [CACHE_TAGS.listings]),
    '/proizvodi': cached(WEEK, [CACHE_TAGS.listings]),
    '/kategorija/**': cached(WEEK, [CACHE_TAGS.listings]),
    '/proizvod/**': cached(WEEK),
    // Akcija ima stanje po datumu (uskoro, u tijeku), pa najviše sat vremena.
    '/ciscenje-zaliha': cached(3600, [CACHE_TAGS.listings]),
    // Tekstualne stranice (kontakt i radno vrijeme u podnožju dolaze iz postavki).
    '/o-nama': cached(WEEK),
    '/kontakt': cached(WEEK),
    '/dostava': cached(WEEK),
    '/povrat-i-zamjena': cached(WEEK),
    '/kupovina-u-mostaru': cached(WEEK),
    '/poklon-bon': cached(WEEK),
    '/uvjeti-kupnje': cached(WEEK),
    '/politika-privatnosti': cached(WEEK),
    '/blog': cached(WEEK, [CACHE_TAGS.blog]),
    '/blog/**': cached(WEEK, [CACHE_TAGS.blog]),
    // Sitemap, Merchant feed i sažetak za AI asistente (server/routes/llms.txt.ts) čitaju cijelu bazu.
    '/sitemap.xml': cached(DAY, [CACHE_TAGS.listings, CACHE_TAGS.blog]),
    '/merchant-feed.xml': cached(DAY, [CACHE_TAGS.listings]),
    '/llms.txt': cached(DAY, [CACHE_TAGS.listings]),
    // robots.txt i ikone za mobitel (manifest preglednik traži pri svakom posjetu) mijenjaju se samo deployem.
    '/robots.txt': cached(WEEK),
    '/site.webmanifest': cached(WEEK),
    // Stare adrese kategorija (katalog prije studenog 2026.), koje Google još traži: 301 na nove.
    // Ne stvaraj kategoriju s ovim slugom, jer bi je preusmjerenje skrilo.
    ...Object.fromEntries(
      Object.entries(OLD_CATEGORY_REDIRECTS).map(([from, to]) => [
        `/kategorija/${from}`,
        { redirect: { to: `/kategorija/${to}`, statusCode: 301 } },
      ]),
    ),
  },
})
