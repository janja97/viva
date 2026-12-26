import type { H3Event } from 'h3'

// Stranice s greškom (npr. 404 za proizvod koji je još skriven) ne smiju ostati u Netlifyjevom kešu tjedan dana:
// kad se proizvod objavi, kupci bi i dalje dobivali 404. Kratki keš od minute i dalje štiti server od robota
// koji traže nepostojeće adrese. Pravilo routeRules (cached) bi inače vrijedilo i za greške.
// Greške (createError) idu mimo beforeResponse, pa se zaglavlje postavlja i u kuki error.
const SHORT_CACHE = 'public, max-age=60, durable'

function shortCache(event: H3Event) {
  setResponseHeader(event, 'Netlify-CDN-Cache-Control', SHORT_CACHE)
}

export default defineNitroPlugin((nitroApp) => {
  nitroApp.hooks.hook('error', (_error, { event }) => {
    if (event) shortCache(event)
  })
  nitroApp.hooks.hook('beforeResponse', (event) => {
    if (getResponseStatus(event) >= 400) shortCache(event)
  })
})
