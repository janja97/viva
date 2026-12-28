import { ApiError, readJson, type ApiContext } from './context.ts'
import { callAdmin, requireRole } from './supabase.ts'

const ROLES = ['super_admin', 'admin', 'viewer']
// Oko 100 godina, jer Supabase nema trajnu blokadu.
const BLOCK_DURATION = '876000h'

export async function createUser(request: Request, ctx: ApiContext) {
  const actor = await requireRole(request, ctx, ['super_admin', 'admin'])

  const body = await readJson(request)
  const email = String(body.email ?? '').trim().toLowerCase()
  const password = String(body.password ?? '')
  const role = String(body.role ?? '')

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new ApiError(400, 'E-mail adresa nije ispravna.')
  if (password.length < 8) throw new ApiError(400, 'Lozinka mora imati barem 8 znakova.')
  if (!ROLES.includes(role)) throw new ApiError(400, 'Uloga nije ispravna.')
  if (role === 'super_admin' && actor.role !== 'super_admin') {
    throw new ApiError(403, 'Samo super admin može dodijeliti ovu ulogu.')
  }

  const created = await callAdmin<{ id: string }>(ctx, '/auth/v1/admin/users', {
    method: 'POST',
    body: { email, password, email_confirm: true },
  })
  if (!created.ok) {
    if (created.code === 'email_exists') throw new ApiError(409, 'Račun s tim e-mailom već postoji.')
    if (created.code === 'weak_password') throw new ApiError(400, 'Lozinka je preslaba.')
    console.error(created)
    throw new ApiError(500, 'Račun nije stvoren.')
  }

  const saved = await callAdmin(ctx, '/rest/v1/user_roles', { method: 'POST', body: { user_id: created.data.id, role } })
  if (!saved.ok) {
    // Bez uloge račun ne bi imao smisla, a e-mail bi ostao zauzet.
    console.error(saved)
    await callAdmin(ctx, `/auth/v1/admin/users/${created.data.id}`, { method: 'DELETE' })
    throw new ApiError(500, 'Uloga nije spremljena.')
  }
  return { id: created.data.id }
}

export async function deleteUser(request: Request, ctx: ApiContext, id: string) {
  const actor = await requireRole(request, ctx, ['super_admin'])
  if (id === actor.id) throw new ApiError(400, 'Ne možeš obrisati vlastiti račun.')

  const result = await callAdmin(ctx, `/auth/v1/admin/users/${id}`, { method: 'DELETE' })
  if (!result.ok) {
    console.error(result)
    throw new ApiError(500, 'Korisnik nije obrisan.')
  }
  return { id }
}

export async function blockUser(request: Request, ctx: ApiContext, id: string) {
  const actor = await requireRole(request, ctx, ['super_admin'])
  const { blocked } = await readJson(request)
  if (typeof blocked !== 'boolean') throw new ApiError(400, 'Neispravan zahtjev.')
  if (id === actor.id) throw new ApiError(400, 'Ne možeš blokirati vlastiti račun.')

  const result = await callAdmin(ctx, `/auth/v1/admin/users/${id}`, {
    method: 'PUT',
    body: { ban_duration: blocked ? BLOCK_DURATION : 'none' },
  })
  if (!result.ok) {
    console.error(result)
    throw new ApiError(500, 'Promjena blokade nije uspjela.')
  }
  return { id, blocked }
}
