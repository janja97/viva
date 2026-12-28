import { fetchAllRows } from './fetchAllRows'
import type { SupabaseClient } from '@supabase/supabase-js'

// Adrese svih javnih stranica koje ovise o bazi: vidljivi proizvodi (svaka boja), aktivne kategorije i objavljeni članci.
// Koristi ih objava (nuxt.config.ts, hook prerender:routes). Greška baze ruši objavu, pa na webu ostaje prethodna
// ispravna verzija, umjesto trgovine bez proizvoda.
export async function fetchShopRoutes(supabase: SupabaseClient): Promise<string[]> {
  type Product = { product_colors: { slug: string }[] }
  const [products, categories, posts] = await Promise.all([
    fetchAllRows<Product>((from, to) => supabase
      .from('products')
      .select('id, categories!products_category_id_fkey!inner(is_active), product_colors(slug)')
      .eq('is_visible', true)
      .eq('categories.is_active', true)
      .order('id')
      .range(from, to) as unknown as PromiseLike<{ data: Product[] | null; error: unknown }>),
    fetchAllRows<{ slug: string }>((from, to) => supabase
      .from('categories').select('slug').eq('is_active', true).order('id').range(from, to)),
    fetchAllRows<{ slug: string }>((from, to) => supabase
      .from('blog_posts').select('slug').eq('is_published', true).order('id').range(from, to)),
  ])
  if (!products.length) throw new Error('Baza nije vratila nijedan proizvod, objava se prekida.')
  return [
    ...products.flatMap((product) => product.product_colors.map((color) => `/proizvod/${color.slug}`)),
    ...categories.map((category) => `/kategorija/${category.slug}`),
    ...posts.map((post) => `/blog/${post.slug}`),
  ]
}
