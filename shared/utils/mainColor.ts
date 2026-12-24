// Glavna boja proizvoda: prva po redoslijedu koja ima sliku (inače prva).
// Njezin URL je canonical svih boja istog proizvoda i jedini je u sitemapu, po Googleovoj uputi za varijante
// s vlastitim URL-om ("include the canonical product URL on all variant pages"). Ostale boje i dalje
// imaju svoje stranice i poveznice, ali ih Google ne broji kao zasebne, skoro iste stranice.
// Isto pravilo koriste stranica proizvoda, sitemap i Merchant feed.
export function mainColor<T extends { sort_order: number; images: unknown[] }>(colors: T[]) {
  const sorted = [...colors].sort((a, b) => a.sort_order - b.sort_order)
  return sorted.find((color) => color.images.length) ?? sorted[0]
}
