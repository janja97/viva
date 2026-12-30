import tailwindcss from '@tailwindcss/vite'
import { createClient } from '@supabase/supabase-js'
import { fetchShopRoutes } from './shared/utils/shopRoutes'

// Netlify pri izgradnji postavlja CONTEXT: production, deploy-preview ili branch-deploy. Projekt nema Node tipove.
const env = (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env ?? {}
const NETLIFY_CONTEXT = env.CONTEXT ?? ''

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

// Javne stranice bez podataka iz baze u adresi. Proizvode, kategorije i članke dodaje fetchShopRoutes.
// Nova javna stranica mora ući ovamo, inače je nema na webu (Google bi dobio 404).
const STATIC_PAGES = [
  '/', '/proizvodi', '/ciscenje-zaliha', '/blog', '/o-nama', '/kontakt', '/dostava', '/povrat-i-zamjena',
  '/kupovina-u-mostaru', '/poklon-bon', '/uvjeti-kupnje', '/politika-privatnosti',
  '/kosarica', '/lista-zelja', '/pretraga', '/odjava',
]
const STATIC_FILES = ['/sitemap.xml', '/merchant-feed.xml', '/llms.txt', '/robots.txt', '/site.webmanifest']

export default defineNuxtConfig({
  compatibilityDate: '2026-11-01',
  devtools: { enabled: false },
  // Samo za `npm run dev`. Bez zadane adrese Nuxt 4.6 daje `{}`, a @nuxt/cli 4.0 tada pada
  // ("options.hostname.toLowerCase is not a function").
  devServer: { host: 'localhost' },
  // Jost je na svim stranicama, pa je ovdje (a ne u rasporedima) da i on ide u stranicu, bez zasebne CSS datoteke.
  css: ['@fontsource-variable/jost', '~/assets/css/main.css'],
  // CSS je u samoj stranici, pa prvi prikaz ne čeka zasebnu datoteku (brži FCP i LCP na mobitelu).
  features: { inlineStyles: true },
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
    // Tajni ključevi (Supabase, Resend) nisu ovdje, nego ih čita samo server/edge/ iz env varijabli.
    public: {
      supabaseUrl: '',
      supabasePublishableKey: '',
      siteUrl: '',
      siteName: 'Boutique Viva',
      // Netlifyjev pregled grane ili PR-a (ne produkcija): stranice tada imaju noindex, a robots.txt zabranjuje sve.
      // Netlify sam postavlja CONTEXT pri izgradnji.
      previewDeploy: ['branch-deploy', 'deploy-preview'].includes(NETLIFY_CONTEXT),
      // Kad je ova verzija složena. Kasnija promjena u bazi znači da stranicu treba osvježiti (plugins/04.fresh.client.ts).
      builtAt: Date.now(),
    },
  },
  // Cijela trgovina se pri objavi složi u gotove datoteke (npm run generate), pa otvaranje stranice ne pokreće
  // server i ne troši Netlifyjev limit "Functions". Jedini kod na serveru je Edge funkcija za /api (server/edge/).
  // Bez _payload.json: kretanje po webu čita bazu izravno, pa su cijene uvijek svježe.
  experimental: { payloadExtraction: false },
  nitro: {
    preset: 'netlify-static',
    // kontakt.html umjesto kontakt/index.html, inače Netlify /kontakt preusmjerava na /kontakt/.
    prerender: { autoSubfolderIndex: false, crawlLinks: false, failOnError: true, concurrency: 8, retry: 3, retryDelay: 1000 },
  },
  hooks: {
    async 'prerender:routes'({ routes }) {
      const { NUXT_PUBLIC_SUPABASE_URL: url, NUXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: key } = env
      if (!url || !key) throw new Error('Za objavu trebaju NUXT_PUBLIC_SUPABASE_URL i NUXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY.')
      // Adresa ulazi u canonical, sitemap i JSON-LD svake stranice, pa bez nje Google ne smije dobiti novu verziju.
      if (NETLIFY_CONTEXT === 'production' && !env.NUXT_PUBLIC_SITE_URL?.startsWith('https://')) {
        throw new Error('NUXT_PUBLIC_SITE_URL mora biti adresa weba (https://...) i dostupna pri izgradnji (Builds).')
      }
      const supabase = createClient(url, key, { auth: { persistSession: false } })
      for (const route of [...STATIC_PAGES, ...STATIC_FILES, ...await fetchShopRoutes(supabase)]) routes.add(route)
    },
  },
  routeRules: {
    // Admin radi samo u pregledniku i ne smije u Google.
    '/admin/**': {
      ssr: false,
      headers: { 'X-Robots-Tag': 'noindex, nofollow' },
    },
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
