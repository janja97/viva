// Stranice su gotove datoteke složene pri zadnjoj objavi (nuxt.config.ts). Ako se u bazi otad nešto promijenilo
// (shop_site_changed_at, migracija 0052), podaci otvorene stranice tiho se osvježe iz baze, pa kupac vidi točnu
// cijenu i zalihu. Kretanje po webu ionako uvijek čita bazu.
// Filtre, pretragu i token iz adrese gotova datoteka ne poznaje, pa se takva stranica stvara iznova.
const QUERY_PARAMS = ['stranica', 'boja', 'velicina', 'od', 'do', 'poredaj', 'snizeno', 'dostupno', 'duljina', 'peta', 'kategorija', 'popust', 'q', 'token']

export default defineNuxtPlugin((nuxtApp) => {
  if (!nuxtApp.payload.serverRendered) return
  const version = usePageVersion()
  const { builtAt } = useRuntimeConfig().public
  const supabase = useSupabase()
  const route = useRoute()

  nuxtApp.hooks.hookOnce('app:suspense:resolve', async () => {
    const path = route.path
    if (QUERY_PARAMS.some((name) => route.query[name] !== undefined)) version.value++

    const { data, error } = await supabase.rpc('shop_site_changed_at')
    // Baza ne odgovara: ostaje gotova stranica, jer bi neuspjelo osvježavanje obrisalo i ono što se vidi.
    // Iznimka je baza bez migracije 0052 (PGRST202), kad se uvijek osvježava.
    if (error ? error.code !== 'PGRST202' : Date.parse(data) < builtAt) return

    // Prvo podaci, pa tek onda nova stranica: Nuxt već učitane podatke ne traži ponovno samo zbog novog ključa.
    await refreshNuxtData()
    if (route.path === path) version.value++
  })
})
