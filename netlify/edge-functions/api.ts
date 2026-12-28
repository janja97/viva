import { handleApi } from '../../server/edge/router.ts'

declare const Netlify: { env: { get: (name: string) => string | undefined } }
type EdgeContext = {
  ip?: string
  geo?: { city?: string; country?: { code?: string }; subdivision?: { name?: string } }
}

// Jedini kod na Netlifyjevom serveru: posjete, newsletter i korisnici (server/edge/). Edge funkcije imaju svoj
// limit i ne troše "Functions". Sve ostalo su gotove datoteke složene pri objavi.
export default (request: Request, context: EdgeContext) => handleApi(request, {
  env: (name) => Netlify.env.get(name) ?? '',
  ip: context.ip ?? '',
  geo: {
    country: context.geo?.country?.code ?? '',
    region: context.geo?.subdivision?.name ?? '',
    city: context.geo?.city ?? '',
  },
})

export const config = { path: '/api/*' }
