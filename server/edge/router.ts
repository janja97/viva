import { ApiError, type ApiContext } from './context.ts'
import { subscribe } from './newsletter.ts'
import { blockUser, createUser, deleteUser } from './users.ts'
import { trackVisit } from './visit.ts'

const USER_PATH = /^\/api\/admin\/users\/([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})$/i

// Sve /api rute. Oblik greške ({ statusCode, message }) čitaju teamErrorMessage i SiteNewsletter.
export async function handleApi(request: Request, ctx: ApiContext): Promise<Response> {
  try {
    const { pathname } = new URL(request.url)
    const route = `${request.method} ${pathname.replace(/\/$/, '')}`
    if (route === 'POST /api/visit') return json(await trackVisit(request, ctx))
    if (route === 'POST /api/newsletter') return json(await subscribe(request, ctx))
    if (route === 'POST /api/admin/users') return json(await createUser(request, ctx), 201)
    const userId = pathname.match(USER_PATH)?.[1]
    if (userId && request.method === 'DELETE') return json(await deleteUser(request, ctx, userId))
    if (userId && request.method === 'PATCH') return json(await blockUser(request, ctx, userId))
    throw new ApiError(404, 'Ne postoji.')
  } catch (error) {
    if (error instanceof ApiError) return json({ statusCode: error.status, message: error.message }, error.status)
    console.error(error)
    return json({ statusCode: 500, message: 'Došlo je do greške. Pokušajte ponovno.' }, 500)
  }
}

const json = (data: unknown, status = 200) => Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } })
