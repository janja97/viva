import { handleApi } from '../edge/router.ts'

// Samo za lokalni razvoj (npm run dev). Na Netlifyju iste rute poslužuje Edge funkcija netlify/edge-functions/api.ts.
export default defineEventHandler((event) => {
  const env = (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env ?? {}
  return handleApi(toWebRequest(event), {
    env: (name) => env[name] ?? '',
    ip: getRequestIP(event) ?? '',
    geo: { country: '', region: '', city: '' },
  })
})
