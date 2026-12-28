import { checkNewsletterEmail, NEWSLETTER_MIN_FILL_MS } from '../../shared/utils/newsletterGuard.ts'
import { ApiError, readJson, type ApiContext } from './context.ts'
import { sendNewsletterCode, type NewsletterCode } from './newsletterEmail.ts'
import { allowRequest } from './rateLimit.ts'
import { callAdmin } from './supabase.ts'

// Javna prijava na newsletter. Iznimka od pravila za server rute: ne traži prijavu,
// a tajni ključ koristi samo za newsletter_subscribe, koju posjetitelji ne smiju zvati izravno.
// Kod se nikad ne vraća pregledniku, nego ide samo na upisanu adresu.
export async function subscribe(request: Request, ctx: ApiContext) {
  const body = await readJson(request)

  // Skriveno polje "website" popunjavaju samo botovi, a čovjek ne pošalje formu za manje od 2,5 s
  // (ili bez JavaScripta forme, kad vremena nema). Odgovor je kao za uspjeh, da bot ne zna da je blokiran.
  const elapsed = Number(body.elapsed)
  if (body.website || !Number.isFinite(elapsed) || elapsed < NEWSLETTER_MIN_FILL_MS) return { ok: true }

  const check = checkNewsletterEmail(body.email)
  if (!check.ok) throw new ApiError(400, check.message)
  const email = check.email

  // Najviše 5 prijava s iste IP adrese na sat (obitelj ili ured na istoj mreži stane u to).
  if (ctx.ip && !allowRequest(`newsletter:${ctx.ip}`, 5, 60 * 60 * 1000)) {
    throw new ApiError(429, 'Previše prijava s ove mreže. Pokušajte ponovno za sat vremena.')
  }

  const result = await callAdmin<(NewsletterCode & { is_new: boolean }) | null>(ctx, '/rest/v1/rpc/newsletter_subscribe', {
    method: 'POST',
    body: { p_email: email },
  })
  // Ukupna granica za cijelu trgovinu (migracija 0051).
  if (!result.ok && result.code === 'P0001') {
    throw new ApiError(429, result.message)
  }
  if (!result.ok) {
    console.error(result)
    throw new ApiError(500, 'Prijava trenutno nije moguća. Pokušajte ponovno kasnije.')
  }

  // Postojeća adresa ne dobiva novi kod, a odgovor je isti, da se ne otkrije tko je već prijavljen.
  if (result.data?.is_new) {
    try {
      await sendNewsletterCode(ctx, email, result.data)
    } catch (sendError) {
      console.error(sendError)
    }
  }

  return { ok: true }
}
