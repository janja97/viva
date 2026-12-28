import { ApiError, type ApiContext } from './context.ts'

type Result<T> = { ok: true; data: T } | { ok: false; status: number; code: string; message: string }

// Mali poziv Supabasea bez supabase-js, da Edge funkcija ostane mala i brza.
async function call<T>(ctx: ApiContext, key: string, path: string, init: { method?: string; body?: unknown; token?: string } = {}): Promise<Result<T>> {
  const response = await fetch(`${ctx.env('NUXT_PUBLIC_SUPABASE_URL')}${path}`, {
    method: init.method ?? 'GET',
    headers: {
      apikey: key,
      // Stari ključevi (JWT) idu i kao Bearer, a novi (sb_...) samo kao apikey.
      ...(init.token ? { Authorization: `Bearer ${init.token}` } : key.startsWith('sb_') ? {} : { Authorization: `Bearer ${key}` }),
      ...(init.body !== undefined && { 'Content-Type': 'application/json' }),
    },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
  })
  const text = await response.text()
  let data: unknown = null
  try {
    data = text ? JSON.parse(text) : null
  } catch {
    // Odgovor nije JSON (npr. prolazna greška poslužitelja).
  }
  if (response.ok) return { ok: true, data: data as T }
  const error = (data ?? {}) as { error_code?: string; code?: unknown; message?: string; msg?: string }
  return {
    ok: false,
    status: response.status,
    code: String(error.error_code ?? error.code ?? ''),
    message: error.message ?? error.msg ?? `Supabase ${response.status}`,
  }
}

export const callPublic = <T>(ctx: ApiContext, path: string, init?: Parameters<typeof call>[3]) =>
  call<T>(ctx, ctx.env('NUXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY'), path, init)

// Tajni ključ zaobilazi RLS, zato svaka ruta koja ga koristi sama provjerava ulogu (requireRole).
export function callAdmin<T>(ctx: ApiContext, path: string, init?: Parameters<typeof call>[3]) {
  const key = ctx.env('NUXT_SUPABASE_SECRET_KEY')
  if (!key) throw new ApiError(503, 'Nije postavljen NUXT_SUPABASE_SECRET_KEY.')
  if (key.startsWith('sb_publishable_')) {
    throw new ApiError(503, 'NUXT_SUPABASE_SECRET_KEY sadrži javni ključ. Upiši ključ koji počinje sa sb_secret_.')
  }
  return call<T>(ctx, key, path, init)
}

export const bearerToken = (request: Request) => request.headers.get('authorization')?.match(/^Bearer (.+)$/)?.[1] ?? ''

export async function requireRole(request: Request, ctx: ApiContext, allowedRoles: string[]) {
  const token = bearerToken(request)
  if (!token) throw new ApiError(401, 'Prijava je obavezna.')

  const auth = await callAdmin<{ id?: string; banned_until?: string | null }>(ctx, '/auth/v1/user', { token })
  if (!auth.ok || !auth.data?.id) throw new ApiError(401, 'Prijava je obavezna.')
  // Pristupni token blokiranog korisnika vrijedi do isteka, a tajni ključ zaobilazi RLS.
  if (auth.data.banned_until && new Date(auth.data.banned_until) > new Date()) {
    throw new ApiError(403, 'Nemaš ovlasti za ovu radnju.')
  }

  const roles = await callAdmin<{ role: string }[]>(ctx, `/rest/v1/user_roles?select=role&user_id=eq.${encodeURIComponent(auth.data.id)}`)
  if (!roles.ok) {
    console.error(roles)
    throw new ApiError(500, 'Provjera uloge nije uspjela.')
  }
  const role = roles.data[0]?.role
  if (!role || !allowedRoles.includes(role)) throw new ApiError(403, 'Nemaš ovlasti za ovu radnju.')
  return { id: auth.data.id, role }
}
