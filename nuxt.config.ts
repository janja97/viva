import tailwindcss from '@tailwindcss/vite'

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
const cached = (seconds: number) => ({ isr: seconds, headers: { 'Netlify-Vary': CACHE_VARY } })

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
  // Keširanje javnih stranica na Netlifyjevom CDN-u (cached(sekunde)). Kupac dobiva gotovu stranicu odmah,
  // a Netlify je u pozadini osvježava iz baze. Novi deploy briše sav keš.
  // Besplatni Netlify ima 125.000 poziva servera mjesečno (prosinac 2026. prekoračeno), a svako slaganje
  // stranice je jedan poziv. Zato su trajanja duža, a keš razlikuje samo parametre koje stranica koristi (CACHE_VARY).
  // Košarica, lista želja, pretraga, odjava, /api i admin se ne keširaju, jer ovise o kupcu.
  // Prijava člana tima odlučuje se u pregledniku, pa keš ne miješa kupce i tim.
  routeRules: {
    // Admin radi samo u pregledniku i ne smije u Google.
    '/admin/**': {
      ssr: false,
      headers: { 'X-Robots-Tag': 'noindex, nofollow' },
    },
    // Proizvodi, cijene i zalihe: najviše 30 minuta stari podaci (košarica i narudžba zalihu provjeravaju uživo).
    '/': cached(1800),
    '/proizvodi': cached(1800),
    '/kategorija/**': cached(1800),
    '/proizvod/**': cached(1800),
    // Akcija ima odbrojavanje i stanje (uskoro, u tijeku), pa kraće.
    '/ciscenje-zaliha': cached(300),
    // Tekstualne stranice (kontakt i radno vrijeme dolaze iz postavki): 6 sati.
    '/o-nama': cached(21600),
    '/kontakt': cached(21600),
    '/dostava': cached(21600),
    '/povrat-i-zamjena': cached(21600),
    '/kupovina-u-mostaru': cached(21600),
    '/poklon-bon': cached(21600),
    '/uvjeti-kupnje': cached(21600),
    '/politika-privatnosti': cached(21600),
    '/blog': cached(3600),
    '/blog/**': cached(3600),
    // Sitemap i Merchant feed čitaju cijelu bazu, a Google ih dohvaća rijetko: 6 sati.
    '/sitemap.xml': cached(21600),
    '/merchant-feed.xml': cached(21600),
    // Sažetak trgovine za AI asistente (server/routes/llms.txt.ts).
    '/llms.txt': cached(21600),
    // robots.txt i ikone za mobitel (manifest preglednik traži pri svakom posjetu) mijenjaju se samo deployem.
    '/robots.txt': cached(86400),
    '/site.webmanifest': cached(86400),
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
