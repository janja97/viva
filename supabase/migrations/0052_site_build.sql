-- Trgovina se slaže u gotove stranice pri objavi. Ova migracija:
-- 1. pamti kad se zadnji put promijenilo nešto vidljivo na webu (preglednik tada povuče svježe podatke),
-- 2. svaku noć pokreće novu objavu na Netlifyju, ali samo ako je bilo promjena,
-- 3. daje gumb "Objavi web" u Postavkama.
-- Adresa za pokretanje objave (build hook) upisuje se zasebno i nikad ne ide u git.
begin;

create extension if not exists pg_net with schema extensions;

create table public.site_build (
  id boolean primary key default true check (id),
  changed_at timestamptz not null default now(),
  requested_at timestamptz,
  hook_url text check (hook_url like 'https://api.netlify.com/build_hooks/%')
);
insert into public.site_build default values;

-- Super admin čita i mijenja, a admin, čitatelj i kupci nemaju pristup (tko zna hook_url, može pokretati objave).
alter table public.site_build enable row level security;
revoke all on public.site_build from public, anon, authenticated;
grant select, update on public.site_build to authenticated;
create policy "site_build_super_admin_select" on public.site_build
  for select to authenticated using (public.current_user_role() = 'super_admin');
create policy "site_build_super_admin_update" on public.site_build
  for update to authenticated using (public.current_user_role() = 'super_admin')
  with check (public.current_user_role() = 'super_admin');

create function public.mark_site_changed()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' then
    if old is not distinct from new then
      return null;
    end if;
  end if;
  -- now() je isti u cijeloj transakciji, pa skupna izmjena upisuje samo jednom.
  update public.site_build set changed_at = now() where changed_at < now();
  return null;
end;
$$;
revoke all on function public.mark_site_changed() from public, anon, authenticated;

do $$
declare
  v_table text;
begin
  foreach v_table in array array[
    'products', 'product_colors', 'product_sizes', 'product_images', 'product_categories',
    'categories', 'store_settings', 'promo_pages', 'promo_page_campaigns', 'blog_posts'
  ] loop
    execute format(
      'create trigger mark_site_changed after insert or update or delete on public.%I for each row execute function public.mark_site_changed()',
      v_table
    );
  end loop;
end;
$$;

-- Javno: samo vrijeme zadnje promjene.
create function public.shop_site_changed_at()
returns timestamptz
language sql
stable
security definer
set search_path = ''
as $$
  select changed_at from public.site_build;
$$;
revoke all on function public.shop_site_changed_at() from public;
grant execute on function public.shop_site_changed_at() to anon, authenticated, service_role;

-- Pokreće objavu. Vraća: requested, recent (pokrenuta je u zadnjih 10 minuta) ili no_hook.
create function public.start_site_build()
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_build public.site_build;
begin
  select * into v_build from public.site_build for update;
  if v_build.hook_url is null then
    return 'no_hook';
  end if;
  if v_build.requested_at > now() - interval '10 minutes' then
    return 'recent';
  end if;
  perform net.http_post(url := v_build.hook_url, body := '{}'::jsonb);
  update public.site_build set requested_at = now() where id;
  return 'requested';
end;
$$;
revoke all on function public.start_site_build() from public, anon, authenticated;

create function public.request_site_build()
returns text
language plpgsql
security definer
set search_path = ''
as $$
begin
  if coalesce(public.current_user_role()::text, '') not in ('super_admin', 'admin') then
    raise exception 'Nemaš ovlasti za ovu radnju.' using errcode = '42501';
  end if;
  return public.start_site_build();
end;
$$;
revoke all on function public.request_site_build() from public, anon;
grant execute on function public.request_site_build() to authenticated;

-- Svaku noć (4 h zimi, 5 h ljeti po Mostaru), samo ako je od zadnje pokrenute objave bilo promjena.
select cron.schedule('objava-weba', '0 3 * * *',
  $cron$select public.start_site_build() from public.site_build where requested_at is null or changed_at > requested_at$cron$);

commit;
