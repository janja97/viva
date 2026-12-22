// Puni naslov stranice za Google: "Naslov | Boutique Viva".
// Google reže naslove duže od otprilike 60 znakova, pa naziv trgovine ide samo kad stane,
// a dugi naslov ostaje bez njega (naziv trgovine Google ionako prikazuje iznad rezultata, iz WebSite JSON-LD-a).
const MAX_FULL_TITLE = 65

export function pageTitle(title: string | undefined, siteName: string) {
  if (!title) return siteName
  const full = `${title} | ${siteName}`
  return full.length <= MAX_FULL_TITLE ? full : title
}
