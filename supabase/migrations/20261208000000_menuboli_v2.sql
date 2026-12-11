-- =====================================================================
-- MenuBoli v2.0.0 — database schema, row-level security, storage rules
-- Run this ONCE in Supabase → SQL Editor → New query → paste → Run.
-- It is safe to run again: every statement is "if not exists" / "or replace".
-- =====================================================================

-- ---------- 0. Helpers ------------------------------------------------
create or replace function public.set_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;

-- ---------- 1. Platform operators (super-admin) ------------------------
-- Only rows added by hand in the SQL editor make someone an operator.
-- RLS is on and there are NO policies, so no app user can read or change it.
create table if not exists public.platform_admins (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  note       text,
  created_at timestamptz not null default now()
);
alter table public.platform_admins enable row level security;
revoke all on table public.platform_admins from anon, authenticated;

create or replace function public.is_platform_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.platform_admins a where a.user_id = auth.uid());
$$;

-- ---------- 2. Restaurants ---------------------------------------------
create table if not exists public.restaurants (
  id          uuid primary key default gen_random_uuid(),
  owner_id    uuid not null unique default auth.uid() references auth.users(id) on delete cascade,
  slug        text not null,
  name        text not null,
  address     text,
  tagline_en  text,
  tagline_hi  text,
  whatsapp    text not null,
  logo_path   text,
  cover_path  text,
  currency    text not null default 'INR',
  status      text not null default 'active',
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  constraint restaurants_name_len    check (char_length(btrim(name)) between 2 and 80),
  constraint restaurants_address_len check (address is null or char_length(address) <= 200),
  constraint restaurants_tagline_len check (coalesce(char_length(tagline_en),0) <= 120 and coalesce(char_length(tagline_hi),0) <= 120),
  constraint restaurants_whatsapp    check (whatsapp ~ '^[1-9][0-9]{7,14}$'),
  constraint restaurants_slug_format check (slug ~ '^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$' and slug !~ '--'),
  constraint restaurants_slug_reserved check (slug not in ('admin','administrator','dashboard','api','app','www','r','login','signup','register',
                                     'privacy','terms','help','support','menuboli','static','assets','fonts','config','ops','console','root','system')),
  constraint restaurants_status      check (status in ('active','disabled')),
  constraint restaurants_currency    check (currency in ('INR')),
  constraint restaurants_logo_path   check (logo_path  is null or logo_path  like id::text || '/%'),
  constraint restaurants_cover_path  check (cover_path is null or cover_path like id::text || '/%')
);
create unique index if not exists restaurants_slug_key on public.restaurants (lower(slug));

-- Owners may edit their profile but never their status or owner (only an operator can).
create or replace function public.restaurants_guard()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.slug := lower(btrim(new.slug));
  new.name := btrim(new.name);
  if tg_op = 'INSERT' then
    if new.status <> 'active' and not public.is_platform_admin() then
      raise exception 'status can only be set by the platform' using errcode = '42501';
    end if;
  elsif tg_op = 'UPDATE' then
    if (new.status is distinct from old.status or new.owner_id is distinct from old.owner_id
        or new.created_at is distinct from old.created_at or new.id is distinct from old.id)
       and not public.is_platform_admin() then
      raise exception 'status can only be changed by the platform' using errcode = '42501';
    end if;
  end if;
  return new;
end $$;

drop trigger if exists restaurants_guard on public.restaurants;
create trigger restaurants_guard before insert or update on public.restaurants
  for each row execute function public.restaurants_guard();
drop trigger if exists restaurants_updated_at on public.restaurants;
create trigger restaurants_updated_at before update on public.restaurants
  for each row execute function public.set_updated_at();

-- The restaurant the signed-in user owns (or null). Used by policies.
create or replace function public.my_restaurant_id()
returns uuid language sql stable security definer set search_path = '' as $$
  select r.id from public.restaurants r where r.owner_id = auth.uid();
$$;

-- ---------- 3. Categories ----------------------------------------------
create table if not exists public.categories (
  id            uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  name_en       text not null,
  name_hi       text,
  position      integer not null default 0,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  constraint categories_name_len check (char_length(btrim(name_en)) between 1 and 60 and coalesce(char_length(name_hi),0) <= 60),
  constraint categories_id_restaurant unique (id, restaurant_id)
);
create index if not exists categories_restaurant_idx on public.categories (restaurant_id, position);
drop trigger if exists categories_updated_at on public.categories;
create trigger categories_updated_at before update on public.categories
  for each row execute function public.set_updated_at();

-- ---------- 4. Dishes ----------------------------------------------------
create table if not exists public.dishes (
  id            uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  category_id   uuid not null,
  name_en       text not null,
  name_hi       text,
  desc_en       text,
  desc_hi       text,
  price         numeric(10,2) not null,
  is_veg        boolean not null default true,
  spice         smallint not null default 0,
  available     boolean not null default true,
  photo_path    text,
  story_en      text,
  story_hi      text,
  position      integer not null default 0,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  -- a dish can only sit in a category of the SAME restaurant
  constraint dishes_category_fk foreign key (category_id, restaurant_id)
    references public.categories (id, restaurant_id) on delete cascade,
  constraint dishes_name_len  check (char_length(btrim(name_en)) between 1 and 80 and coalesce(char_length(name_hi),0) <= 80),
  constraint dishes_desc_len  check (coalesce(char_length(desc_en),0) <= 300 and coalesce(char_length(desc_hi),0) <= 300),
  constraint dishes_story_len check (coalesce(char_length(story_en),0) <= 1200 and coalesce(char_length(story_hi),0) <= 1200),
  constraint dishes_price     check (price >= 0 and price <= 1000000),
  constraint dishes_spice     check (spice between 0 and 3),
  constraint dishes_photo_path check (photo_path is null or photo_path like restaurant_id::text || '/%')
);
create index if not exists dishes_restaurant_idx on public.dishes (restaurant_id, category_id, position);
drop trigger if exists dishes_updated_at on public.dishes;
create trigger dishes_updated_at before update on public.dishes
  for each row execute function public.set_updated_at();

-- Keep the free tier healthy: generous per-restaurant limits.
create or replace function public.menu_limits()
returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_table_name = 'dishes' and (select count(*) from public.dishes d where d.restaurant_id = new.restaurant_id) >= 500 then
    raise exception 'dish limit reached (500)' using errcode = '54000';
  end if;
  if tg_table_name = 'categories' and (select count(*) from public.categories c where c.restaurant_id = new.restaurant_id) >= 60 then
    raise exception 'category limit reached (60)' using errcode = '54000';
  end if;
  return new;
end $$;
drop trigger if exists dishes_limit on public.dishes;
create trigger dishes_limit before insert on public.dishes for each row execute function public.menu_limits();
drop trigger if exists categories_limit on public.categories;
create trigger categories_limit before insert on public.categories for each row execute function public.menu_limits();

-- ---------- 5. Orders log ------------------------------------------------
-- Written only through log_order() (below); guests never touch the table.
create table if not exists public.orders (
  id            uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  code          text not null,
  table_no      text,
  items         jsonb not null,
  item_count    integer not null,
  total         numeric(12,2) not null,
  note          text,
  lang          text,
  created_at    timestamptz not null default now(),
  constraint orders_table_len check (table_no is null or char_length(table_no) <= 10),
  constraint orders_note_len  check (note is null or char_length(note) <= 300)
);
create index if not exists orders_restaurant_idx on public.orders (restaurant_id, created_at desc);

-- ---------- 6. Row-level security ---------------------------------------
alter table public.restaurants enable row level security;
alter table public.categories  enable row level security;
alter table public.dishes      enable row level security;
alter table public.orders      enable row level security;

-- Guests (anon) get nothing from the tables directly; the public menu is served by get_public_menu().
revoke all on table public.restaurants, public.categories, public.dishes, public.orders from anon;
grant select, insert, update, delete on table public.restaurants, public.categories, public.dishes to authenticated;
grant select, delete on table public.orders to authenticated;
revoke insert, update, truncate, references, trigger on table public.orders from authenticated;
revoke truncate, references, trigger on table public.restaurants, public.categories, public.dishes from authenticated;

-- restaurants
drop policy if exists restaurants_select on public.restaurants;
create policy restaurants_select on public.restaurants for select to authenticated
  using (owner_id = (select auth.uid()) or (select public.is_platform_admin()));
drop policy if exists restaurants_insert on public.restaurants;
create policy restaurants_insert on public.restaurants for insert to authenticated
  with check (owner_id = (select auth.uid()));
drop policy if exists restaurants_update on public.restaurants;
create policy restaurants_update on public.restaurants for update to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
drop policy if exists restaurants_delete on public.restaurants;
create policy restaurants_delete on public.restaurants for delete to authenticated
  using (owner_id = (select auth.uid()));

-- categories
drop policy if exists categories_select on public.categories;
create policy categories_select on public.categories for select to authenticated
  using (restaurant_id = (select public.my_restaurant_id()) or (select public.is_platform_admin()));
drop policy if exists categories_write on public.categories;
create policy categories_write on public.categories for all to authenticated
  using (restaurant_id = (select public.my_restaurant_id()))
  with check (restaurant_id = (select public.my_restaurant_id()));

-- dishes
drop policy if exists dishes_select on public.dishes;
create policy dishes_select on public.dishes for select to authenticated
  using (restaurant_id = (select public.my_restaurant_id()) or (select public.is_platform_admin()));
drop policy if exists dishes_write on public.dishes;
create policy dishes_write on public.dishes for all to authenticated
  using (restaurant_id = (select public.my_restaurant_id()))
  with check (restaurant_id = (select public.my_restaurant_id()));

-- orders: owners read / clear their own log
drop policy if exists orders_select on public.orders;
create policy orders_select on public.orders for select to authenticated
  using (restaurant_id = (select public.my_restaurant_id()) or (select public.is_platform_admin()));
drop policy if exists orders_delete on public.orders;
create policy orders_delete on public.orders for delete to authenticated
  using (restaurant_id = (select public.my_restaurant_id()));

-- ---------- 7. Public menu (guests) --------------------------------------
create or replace function public.get_public_menu(p_slug text)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare r public.restaurants%rowtype;
begin
  select * into r from public.restaurants where lower(slug) = lower(btrim(p_slug));
  if not found then return jsonb_build_object('status', 'not_found'); end if;
  if r.status <> 'active' then return jsonb_build_object('status', 'disabled', 'name', r.name); end if;
  return jsonb_build_object(
    'status', 'active',
    'restaurant', jsonb_build_object('id', r.id, 'slug', r.slug, 'name', r.name, 'address', r.address,
        'tagline_en', r.tagline_en, 'tagline_hi', r.tagline_hi, 'whatsapp', r.whatsapp,
        'logo_path', r.logo_path, 'cover_path', r.cover_path, 'currency', r.currency),
    'categories', coalesce((select jsonb_agg(jsonb_build_object('id', c.id, 'name_en', c.name_en, 'name_hi', c.name_hi)
                              order by c.position, c.created_at)
                            from public.categories c where c.restaurant_id = r.id), '[]'::jsonb),
    'dishes', coalesce((select jsonb_agg(jsonb_build_object('id', d.id, 'category_id', d.category_id,
                              'name_en', d.name_en, 'name_hi', d.name_hi, 'desc_en', d.desc_en, 'desc_hi', d.desc_hi,
                              'price', d.price, 'is_veg', d.is_veg, 'spice', d.spice, 'available', d.available,
                              'photo_path', d.photo_path, 'story_en', d.story_en, 'story_hi', d.story_hi)
                              order by d.position, d.created_at)
                        from public.dishes d where d.restaurant_id = r.id), '[]'::jsonb));
end $$;

-- Is a menu address free? (used while a restaurant picks its link)
create or replace function public.slug_available(p_slug text)
returns boolean language sql stable security definer set search_path = '' as $$
  select not exists (select 1 from public.restaurants r where lower(r.slug) = lower(btrim(p_slug))
                     and r.owner_id is distinct from auth.uid());
$$;

-- Record an order when a guest taps "Order on WhatsApp". Prices come from the database,
-- not from the browser, so the log can't be tampered with.
create or replace function public.log_order(p_slug text, p_table text, p_items jsonb, p_note text, p_lang text)
returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare
  r public.restaurants%rowtype; v_items jsonb := '[]'::jsonb; v_total numeric := 0; v_count int := 0;
  it jsonb; d public.dishes%rowtype; q int; v_code text; v_id uuid;
begin
  select * into r from public.restaurants where lower(slug) = lower(btrim(p_slug)) and status = 'active';
  if not found then raise exception 'menu not available' using errcode = 'P0002'; end if;
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) not between 1 and 50 then
    raise exception 'bad items' using errcode = '22023';
  end if;
  if (select count(*) from public.orders o where o.restaurant_id = r.id and o.created_at > now() - interval '1 minute') >= 30 then
    raise exception 'too many orders, try again in a minute' using errcode = '54000';
  end if;
  for it in select * from jsonb_array_elements(p_items) loop
    begin
      q := (it->>'qty')::int;
      select * into d from public.dishes where id = (it->>'id')::uuid and restaurant_id = r.id and available;
    exception when others then raise exception 'bad item' using errcode = '22023';
    end;
    if not found or q is null or q < 1 or q > 99 then raise exception 'bad item' using errcode = '22023'; end if;
    v_items := v_items || jsonb_build_array(jsonb_build_object('id', d.id, 'name', d.name_en, 'qty', q, 'price', d.price));
    v_total := v_total + d.price * q;
    v_count := v_count + q;
  end loop;
  v_code := upper(substr(md5(gen_random_uuid()::text), 1, 5));
  insert into public.orders (restaurant_id, code, table_no, items, item_count, total, note, lang)
  values (r.id, v_code, nullif(left(btrim(coalesce(p_table, '')), 10), ''), v_items, v_count, v_total,
          nullif(left(btrim(coalesce(p_note, '')), 300), ''), left(coalesce(p_lang, 'en'), 5))
  returning id into v_id;
  return jsonb_build_object('id', v_id, 'code', v_code, 'total', v_total);
end $$;

-- ---------- 8. Platform operator functions --------------------------------
-- Each one checks is_platform_admin() itself; for anyone else it fails with "not allowed".
create or replace function public.ops_restaurants()
returns table (id uuid, slug text, name text, owner_email text, whatsapp text, status text,
               dish_count bigint, category_count bigint, order_count bigint, created_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_platform_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  return query
    select r.id, r.slug, r.name, u.email::text, r.whatsapp, r.status,
           (select count(*) from public.dishes d where d.restaurant_id = r.id),
           (select count(*) from public.categories c where c.restaurant_id = r.id),
           (select count(*) from public.orders o where o.restaurant_id = r.id),
           r.created_at
    from public.restaurants r left join auth.users u on u.id = r.owner_id
    order by r.created_at desc;
end $$;

create or replace function public.ops_stats()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_platform_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  return jsonb_build_object(
    'restaurants', (select count(*) from public.restaurants),
    'active',      (select count(*) from public.restaurants where status = 'active'),
    'disabled',    (select count(*) from public.restaurants where status = 'disabled'),
    'dishes',      (select count(*) from public.dishes),
    'photos',      (select count(*) from public.dishes where photo_path is not null),
    'orders',      (select count(*) from public.orders),
    'orders_7d',   (select count(*) from public.orders where created_at > now() - interval '7 days'),
    'new_7d',      (select count(*) from public.restaurants where created_at > now() - interval '7 days'));
end $$;

create or replace function public.ops_set_status(p_id uuid, p_status text)
returns void language plpgsql volatile security definer set search_path = '' as $$
begin
  if not public.is_platform_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  if p_status not in ('active', 'disabled') then raise exception 'bad status' using errcode = '22023'; end if;
  update public.restaurants set status = p_status where id = p_id;
  if not found then raise exception 'not found' using errcode = 'P0002'; end if;
end $$;

create or replace function public.ops_menu(p_id uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v_status text;
begin
  if not public.is_platform_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  select status into v_status from public.restaurants where id = p_id;
  if not found then return jsonb_build_object('status', 'not_found'); end if;
  -- same shape as get_public_menu, but also for a disabled restaurant
  return (select jsonb_build_object(
    'status', v_status,
    'restaurant', (select jsonb_build_object('id', r.id, 'slug', r.slug, 'name', r.name, 'address', r.address,
        'tagline_en', r.tagline_en, 'tagline_hi', r.tagline_hi, 'whatsapp', r.whatsapp,
        'logo_path', r.logo_path, 'cover_path', r.cover_path, 'currency', r.currency) from public.restaurants r where r.id = p_id),
    'categories', coalesce((select jsonb_agg(jsonb_build_object('id', c.id, 'name_en', c.name_en, 'name_hi', c.name_hi)
                              order by c.position, c.created_at) from public.categories c where c.restaurant_id = p_id), '[]'::jsonb),
    'dishes', coalesce((select jsonb_agg(jsonb_build_object('id', d.id, 'category_id', d.category_id,
                              'name_en', d.name_en, 'name_hi', d.name_hi, 'desc_en', d.desc_en, 'desc_hi', d.desc_hi,
                              'price', d.price, 'is_veg', d.is_veg, 'spice', d.spice, 'available', d.available,
                              'photo_path', d.photo_path, 'story_en', d.story_en, 'story_hi', d.story_hi)
                              order by d.position, d.created_at) from public.dishes d where d.restaurant_id = p_id), '[]'::jsonb)));
end $$;

-- Function permissions: guests may only read menus and log orders.
revoke execute on function public.is_platform_admin(), public.my_restaurant_id(), public.ops_restaurants(), public.ops_stats(),
  public.ops_set_status(uuid, text), public.ops_menu(uuid), public.slug_available(text),
  public.restaurants_guard(), public.menu_limits(), public.set_updated_at() from public, anon;
grant execute on function public.is_platform_admin(), public.my_restaurant_id(), public.ops_restaurants(), public.ops_stats(),
  public.ops_set_status(uuid, text), public.ops_menu(uuid), public.slug_available(text) to authenticated;
revoke execute on function public.get_public_menu(text), public.log_order(text, text, jsonb, text, text) from public;
grant execute on function public.get_public_menu(text), public.log_order(text, text, jsonb, text, text) to anon, authenticated;

-- ---------- 9. Storage: one public bucket for menu photos -----------------
-- Files live at  <restaurant_id>/<anything>.  Anyone can view (menus are public);
-- only the owner of that restaurant can add, replace or delete files in its folder.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('menu-images', 'menu-images', true, 5242880, array['image/webp', 'image/jpeg', 'image/png'])
on conflict (id) do update set public = true, file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "menu images owner read"   on storage.objects;
create policy "menu images owner read" on storage.objects for select to authenticated
  using (bucket_id = 'menu-images' and (storage.foldername(name))[1] = (select public.my_restaurant_id())::text);
drop policy if exists "menu images owner insert" on storage.objects;
create policy "menu images owner insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'menu-images' and (storage.foldername(name))[1] = (select public.my_restaurant_id())::text);
drop policy if exists "menu images owner update" on storage.objects;
create policy "menu images owner update" on storage.objects for update to authenticated
  using (bucket_id = 'menu-images' and (storage.foldername(name))[1] = (select public.my_restaurant_id())::text)
  with check (bucket_id = 'menu-images' and (storage.foldername(name))[1] = (select public.my_restaurant_id())::text);
drop policy if exists "menu images owner delete" on storage.objects;
create policy "menu images owner delete" on storage.objects for delete to authenticated
  using (bucket_id = 'menu-images' and (storage.foldername(name))[1] = (select public.my_restaurant_id())::text);

-- ---------- 10. Make yourself the platform operator ------------------------
-- After you sign up once in the app, run (with YOUR email):
--   insert into public.platform_admins (user_id, note)
--   select id, 'owner' from auth.users where email = 'you@example.com';
