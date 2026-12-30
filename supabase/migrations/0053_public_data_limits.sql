-- Kupci i roboti (i AI) iz baze čitaju samo ono što se vidi na webu:
-- 1. e-mail osobe koja je zadnja mijenjala postavke više nije javan,
-- 2. povijest cijena vidi samo prijavljeni tim (web je ne koristi).
-- VAŽNO: pokrenuti tek NAKON objave weba s novim kodom, jer stari kod čita sve stupce postavki.
-- Novi stupac u store_settings koji web treba mora se dodati i u grant ispod i u PUBLIC_SETTINGS_COLUMNS (config/store.ts).
begin;

revoke select on public.store_settings from public, anon, authenticated;
grant select (
  id, phone, whatsapp, viber, email, instagram_url, facebook_url, tiktok_url, opening_hours,
  shipping_price, free_shipping_above, announcement_enabled, announcement_text, order_channel, updated_at
) on public.store_settings to anon, authenticated;

-- Tko je zadnji mijenjao postavke: samo članovi tima (super_admin, admin, viewer).
create or replace function public.admin_settings_updated_by()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select s.updated_by_email from public.store_settings s
  where public.current_user_role() is not null
$$;
revoke all on function public.admin_settings_updated_by() from public, anon;
grant execute on function public.admin_settings_updated_by() to authenticated, service_role;

revoke select on public.product_price_history from public, anon;

commit;
