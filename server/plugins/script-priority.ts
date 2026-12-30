// Nuxt najavljuje sve JavaScript datoteke stranice (modulepreload) s visokim prioritetom, pa se na mobitelu natječu
// s glavnom fotografijom i fontovima. Stranica je gotov HTML i vidi se bez njih, zato im je prioritet nizak (brži LCP).
export default defineNitroPlugin((nitro) => {
  nitro.hooks.hook('render:html', (html) => {
    html.head = html.head.map((part) => part.replaceAll('<link rel="modulepreload"', '<link rel="modulepreload" fetchpriority="low"'))
  })
})
