// Isti izračun koristi forma za pregled i javna stranica proizvoda, kako bi prikaz bio točan.
import { DRESS_LENGTHS, HEEL_HEIGHTS } from '~/config/products'
import { DELIVERY, STORE } from '~/config/store'

const MAX_TITLE = 60
const MAX_DESCRIPTION = 155

function truncate(text: string, max: number) {
  const clean = text.replace(/\s+/g, ' ').trim()
  if (clean.length <= max) return clean
  const cut = clean.slice(0, max - 1)
  const lastSpace = cut.lastIndexOf(' ')
  return `${(lastSpace > 0 ? cut.slice(0, lastSpace) : cut).replace(/[\s,.;:-]+$/, '')}…`
}

interface ProductSeoInput {
  name: string
  colorName: string
  categoryName: string
  description: string
  price: string
  storeOnly: boolean
  metaTitle: string
  metaDescription: string
  // Šifra razlikuje modele istog naziva i boje (npr. više "Čizme Crna"), pa je u naslovu i opisu.
  sku?: string
  dressLength?: string | null
  heelHeight?: string | null
}

// Duljina haljine i visina pete, kao dodatna razlika među sličnim modelima u opisu.
function details({ dressLength, heelHeight }: ProductSeoInput) {
  const length = DRESS_LENGTHS.find((item) => item.value === dressLength)?.label
  const heel = HEEL_HEIGHTS.find((item) => item.value === heelHeight)?.label
  return [length && `Duljina: ${length.toLowerCase()}.`, heel && `Peta: ${heel.toLowerCase()}.`].filter(Boolean).join(' ')
}

// Boja je u naslovu i kod ručnog unosa, jer svaka boja ima svoju stranicu.
// Šifra ide uz naziv i boju (osim ako je već upisana u ručni naslov), jer se modeli istog naziva razlikuju samo po njoj.
export function productSeoTitle({ name, colorName, categoryName, metaTitle, sku = '' }: ProductSeoInput) {
  const manual = metaTitle.trim()
  const code = sku.trim()
  const head = `${manual || name.trim()} ${colorName.trim()}`.trim()
  const base = code && !head.toLowerCase().includes(code.toLowerCase()) ? `${head} ${code}` : head
  if (manual || !categoryName) return truncate(base, MAX_TITLE)
  // Kupci traže lokalno ("polusalonke Mostar"), pa grad ide uz kategoriju kad stane.
  const withCity = `${base} - ${categoryName} Mostar`
  if (withCity.length <= MAX_TITLE) return withCity
  const withCategory = `${base} - ${categoryName}`
  return withCategory.length <= MAX_TITLE ? withCategory : truncate(base, MAX_TITLE)
}

// "37, 38 i 39"
function joinList(items: string[]) {
  return items.length > 1 ? `${items.slice(0, -1).join(', ')} i ${items.at(-1)}` : items[0] ?? ''
}

// Vidljiv tekst na stranici proizvoda koji nema vlastiti opis, da stranica ne bude samo naziv i cijena
// (Google takve stranice ostavlja neindeksiranima). Samo stvarni podaci o proizvodu i potvrđena pravila kupnje.
export function productFallbackText({ name, colorName, categoryName, storeOnly, dressLength, heelHeight, sizesInStock, storeName }: {
  name: string
  colorName: string
  categoryName: string
  storeOnly: boolean
  dressLength?: string | null
  heelHeight?: string | null
  sizesInStock: string[]
  storeName: string
}) {
  const length = DRESS_LENGTHS.find((item) => item.value === dressLength)?.label
  const heel = HEEL_HEIGHTS.find((item) => item.value === heelHeight)?.label
  const category = categoryName ? ` iz naše ponude: ${categoryName.toLowerCase()}` : ''
  return [
    `${name.trim()} u boji ${colorName.trim().toLowerCase()}${category}.`,
    length && `Duljina: ${length.toLowerCase()}.`,
    heel && `Peta: ${heel.toLowerCase()}.`,
    sizesInStock.length && `Na stanju ${sizesInStock.length > 1 ? 'su veličine' : 'je veličina'} ${joinList(sizesInStock)}.`,
    `Model možete isprobati u butiku ${storeName} na ${STORE.floor}u ${STORE.mall}a u Mostaru, bez najave.`,
    !storeOnly && `Možete ga naručiti i online, s dostavom po cijeloj BiH za ${DELIVERY.minDays} do ${DELIVERY.maxDays} dana i plaćanjem pouzećem.`,
  ].filter(Boolean).join(' ')
}

// Bez ručnog opisa: naziv, boja i šifra, opis proizvoda ili kategorija, duljina ili peta i cijena, pa kako se kupuje.
// Mostar i dostava po BiH su na kraju jer se po njima traži, a otpadaju prvi kad tekst ne stane.
export function productSeoDescription(input: ProductSeoInput) {
  if (input.metaDescription.trim()) return truncate(input.metaDescription, MAX_DESCRIPTION)

  const code = input.sku?.trim() ? `, šifra ${input.sku.trim()}` : ''
  const intro = `${input.name.trim()} u boji ${input.colorName.trim().toLowerCase()}${code}.`
  const where = input.storeOnly
    ? 'Dostupno u trgovini u Mepas Mallu u Mostaru.'
    : 'Dostava po BiH, plaćanje pouzećem ili isprobajte u Mepas Mallu u Mostaru.'
  if (input.description.trim()) return truncate(`${intro} ${input.description} ${where}`, MAX_DESCRIPTION)

  const category = input.categoryName ? ` ${input.categoryName}.` : ''
  const extra = details(input)
  const price = input.price ? ` Cijena ${formatPrice(Number(input.price))}.` : ''
  return truncate(`${intro}${category}${extra ? ` ${extra}` : ''}${price} ${where}`, MAX_DESCRIPTION)
}
