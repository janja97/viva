// Zajedničko za /api rute. Isti kod radi u Netlify Edge funkciji (netlify/edge-functions/api.ts, Deno) i lokalno
// (server/api/[...path].ts, npm run dev). Zato nema Nuxtovih auto-importa ni paketa, a uvozi imaju nastavak .ts.
export type ApiContext = {
  env: (name: string) => string
  ip: string
  geo: { country: string; region: string; city: string }
}

export class ApiError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

export async function readJson(request: Request): Promise<Record<string, unknown>> {
  const body: unknown = await request.json().catch(() => null)
  return body && typeof body === 'object' && !Array.isArray(body) ? body as Record<string, unknown> : {}
}
