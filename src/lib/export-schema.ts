/**
 * Static DDL for the public schema, written to match the current database.
 * Used by the admin SQL export so the dump can recreate everything in a fresh
 * Supabase project (tables, enum, helper functions, grants and RLS policies).
 */
export const EXPORT_SCHEMA_SQL = `-- ============================================================
-- SOI Threading Salon - full database export
-- Target: an empty Supabase project (public schema)
--
-- NOTE: user accounts live in the "auth" schema and are NOT part of
-- this file. Re-create the admin logins in the destination project
-- first, then update public.user_roles.user_id to the new auth user
-- ids (or re-insert the roles) so admin sign-in keeps working.
-- ============================================================

create extension if not exists "pgcrypto";

-- ---------- types ----------
do $$
begin
  if not exists (select 1 from pg_type where typname = 'app_role') then
    create type public.app_role as enum ('admin', 'superadmin');
  end if;
end$$;

-- ---------- tables ----------
create table if not exists public.appointments (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  phone text not null,
  email text,
  service_category text,
  service text,
  preferred_date date,
  preferred_time text,
  notes text,
  status text not null default 'new',
  internal_notes text,
  created_at timestamptz not null default now(),
  google_event_id text,
  calendar_synced_at timestamptz
);

create table if not exists public.appointments_deleted (
  backup_id uuid primary key default gen_random_uuid(),
  original_id uuid not null,
  full_name text not null,
  phone text not null,
  email text,
  service_category text,
  service text,
  preferred_date date,
  preferred_time text,
  notes text,
  status text,
  internal_notes text,
  google_event_id text,
  calendar_synced_at timestamptz,
  original_created_at timestamptz,
  deleted_at timestamptz not null default now(),
  deleted_by uuid
);

create table if not exists public.inquiries (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  phone text,
  email text,
  service_interest text,
  preferred_date date,
  preferred_time text,
  message text,
  read boolean not null default false,
  notes text,
  created_at timestamptz not null default now(),
  notified_at timestamptz
);

create table if not exists public.services (
  id uuid primary key default gen_random_uuid(),
  category text not null,
  name text not null,
  price text not null,
  description text,
  featured boolean not null default false,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.offers (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text,
  discount text not null,
  expires_on date,
  terms text,
  image_url text,
  active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.gallery (
  id uuid primary key default gen_random_uuid(),
  category text not null,
  caption text,
  image_url text not null,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.page_views (
  id uuid primary key default gen_random_uuid(),
  path text not null,
  referrer text,
  user_agent text,
  session_id text,
  created_at timestamptz not null default now()
);

create table if not exists public.site_settings (
  id integer primary key default 1,
  salon_name text not null default 'SOI Threading Salon',
  tagline text not null default 'Style of India',
  phone text not null default '551-301-3894',
  email text not null default 'soithreadingsalon@gmail.com',
  address text not null default '180 Hamburg Turnpk, Wayne, NJ 07470',
  website text not null default 'www.soithreadingandsalon.com',
  instagram text not null default '@SOITHREADINGSALON',
  hours_weekday text not null default '10:00 AM to 7:00 PM',
  hours_saturday text not null default '10:00 AM to 6:00 PM',
  hours_sunday text not null default 'Closed',
  maps_url text not null default 'https://maps.google.com/?q=180+Hamburg+Turnpk+Wayne+NJ+07470',
  hero_headline text not null default 'Enhance. Refresh. Radiate.',
  hero_subheadline text not null default 'Experience expert threading, advanced skin care, waxing, hair care, henna, and timeless beauty services in Wayne, NJ.',
  about_text text not null default 'SOI Threading Salon brings timeless Indian beauty traditions together with modern salon care.',
  instagram_qr_url text,
  google_qr_url text,
  calendar_sync_enabled boolean not null default true,
  google_calendar_id text not null default 'primary'
);

create table if not exists public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  role public.app_role not null,
  created_at timestamptz not null default now(),
  unique (user_id, role)
);

-- ---------- helper functions ----------
create or replace function public.has_role(_user_id uuid, _role public.app_role)
returns boolean
language sql
stable
security definer
set search_path to 'public'
as $fn$
  select exists (
    select 1 from public.user_roles
    where user_id = _user_id
      and (
        role = _role
        or (role = 'superadmin'::public.app_role and _role = 'admin'::public.app_role)
      )
  )
$fn$;

create or replace function public.get_public_hours()
returns table(hours_weekday text, hours_saturday text, hours_sunday text)
language sql
stable
security definer
set search_path to 'public'
as $fn$
  select hours_weekday, hours_saturday, hours_sunday
  from public.site_settings
  where id = 1;
$fn$;

create or replace function public.get_taken_slots(_date date)
returns table(preferred_time text)
language sql
stable
security definer
set search_path to 'public'
as $fn$
  select preferred_time
  from public.appointments
  where preferred_date = _date
    and preferred_time is not null
    and status not in ('cancelled','no_show');
$fn$;

-- ---------- grants ----------
grant select, insert, update, delete on public.appointments to authenticated;
grant insert on public.appointments to anon;
grant all on public.appointments to service_role;

grant select, insert, delete on public.appointments_deleted to authenticated;
grant all on public.appointments_deleted to service_role;

grant select, insert, update, delete on public.inquiries to authenticated;
grant insert on public.inquiries to anon;
grant all on public.inquiries to service_role;

grant select, insert, update, delete on public.services to authenticated;
grant select on public.services to anon;
grant all on public.services to service_role;

grant select, insert, update, delete on public.offers to authenticated;
grant select on public.offers to anon;
grant all on public.offers to service_role;

grant select, insert, update, delete on public.gallery to authenticated;
grant select on public.gallery to anon;
grant all on public.gallery to service_role;

grant select, insert on public.page_views to authenticated;
grant insert on public.page_views to anon;
grant all on public.page_views to service_role;

grant select, insert, update, delete on public.site_settings to authenticated;
grant all on public.site_settings to service_role;

grant select on public.user_roles to authenticated;
grant all on public.user_roles to service_role;

grant execute on function public.get_public_hours() to anon, authenticated;
grant execute on function public.get_taken_slots(date) to anon, authenticated;
grant execute on function public.has_role(uuid, public.app_role) to authenticated;

-- ---------- row level security ----------
alter table public.appointments enable row level security;
alter table public.appointments_deleted enable row level security;
alter table public.inquiries enable row level security;
alter table public.services enable row level security;
alter table public.offers enable row level security;
alter table public.gallery enable row level security;
alter table public.page_views enable row level security;
alter table public.site_settings enable row level security;
alter table public.user_roles enable row level security;

drop policy if exists "Anyone can submit an appointment" on public.appointments;
create policy "Anyone can submit an appointment" on public.appointments
  for insert to anon, authenticated with check (
    status = 'new'
    and internal_notes is null
    and google_event_id is null
    and calendar_synced_at is null
  );
drop policy if exists "Admins can read appointments" on public.appointments;
create policy "Admins can read appointments" on public.appointments
  for select to authenticated using (public.has_role(auth.uid(), 'admin'));
drop policy if exists "Admins can update appointments" on public.appointments;
create policy "Admins can update appointments" on public.appointments
  for update to authenticated using (public.has_role(auth.uid(), 'admin'))
  with check (public.has_role(auth.uid(), 'admin'));
drop policy if exists "Admins can delete appointments" on public.appointments;
create policy "Admins can delete appointments" on public.appointments
  for delete to authenticated using (public.has_role(auth.uid(), 'admin'));

drop policy if exists "Admins can view deleted appointments" on public.appointments_deleted;
create policy "Admins can view deleted appointments" on public.appointments_deleted
  for select to authenticated using (public.has_role(auth.uid(), 'admin'));
drop policy if exists "Admins can insert deleted appointments" on public.appointments_deleted;
create policy "Admins can insert deleted appointments" on public.appointments_deleted
  for insert to authenticated with check (public.has_role(auth.uid(), 'admin'));
drop policy if exists "Admins can restore (delete backup)" on public.appointments_deleted;
create policy "Admins can restore (delete backup)" on public.appointments_deleted
  for delete to authenticated using (public.has_role(auth.uid(), 'admin'));

drop policy if exists "Anyone can submit an inquiry" on public.inquiries;
create policy "Anyone can submit an inquiry" on public.inquiries
  for insert to anon, authenticated with check (
    read = false
    and notes is null
    and notified_at is null
  );
drop policy if exists "Admins can read inquiries" on public.inquiries;
create policy "Admins can read inquiries" on public.inquiries
  for select to authenticated using (public.has_role(auth.uid(), 'admin'));
drop policy if exists "Admins can update inquiries" on public.inquiries;
create policy "Admins can update inquiries" on public.inquiries
  for update to authenticated using (public.has_role(auth.uid(), 'admin'))
  with check (public.has_role(auth.uid(), 'admin'));
drop policy if exists "Admins can delete inquiries" on public.inquiries;
create policy "Admins can delete inquiries" on public.inquiries
  for delete to authenticated using (public.has_role(auth.uid(), 'admin'));

drop policy if exists "Anyone can read services" on public.services;
create policy "Anyone can read services" on public.services
  for select to anon, authenticated using (true);
drop policy if exists "Admins can insert services" on public.services;
create policy "Admins can insert services" on public.services
  for insert to authenticated with check (public.has_role(auth.uid(), 'admin'));
drop policy if exists "Admins can update services" on public.services;
create policy "Admins can update services" on public.services
  for update to authenticated using (public.has_role(auth.uid(), 'admin'))
  with check (public.has_role(auth.uid(), 'admin'));
drop policy if exists "Admins can delete services" on public.services;
create policy "Admins can delete services" on public.services
  for delete to authenticated using (public.has_role(auth.uid(), 'admin'));

drop policy if exists "Anyone can read offers" on public.offers;
create policy "Anyone can read offers" on public.offers
  for select to anon, authenticated using (true);
drop policy if exists "Admins can insert offers" on public.offers;
create policy "Admins can insert offers" on public.offers
  for insert to authenticated with check (public.has_role(auth.uid(), 'admin'));
drop policy if exists "Admins can update offers" on public.offers;
create policy "Admins can update offers" on public.offers
  for update to authenticated using (public.has_role(auth.uid(), 'admin'))
  with check (public.has_role(auth.uid(), 'admin'));
drop policy if exists "Admins can delete offers" on public.offers;
create policy "Admins can delete offers" on public.offers
  for delete to authenticated using (public.has_role(auth.uid(), 'admin'));

drop policy if exists "Anyone can read gallery" on public.gallery;
create policy "Anyone can read gallery" on public.gallery
  for select to anon, authenticated using (true);
drop policy if exists "Admins can insert gallery" on public.gallery;
create policy "Admins can insert gallery" on public.gallery
  for insert to authenticated with check (public.has_role(auth.uid(), 'admin'));
drop policy if exists "Admins can update gallery" on public.gallery;
create policy "Admins can update gallery" on public.gallery
  for update to authenticated using (public.has_role(auth.uid(), 'admin'))
  with check (public.has_role(auth.uid(), 'admin'));
drop policy if exists "Admins can delete gallery" on public.gallery;
create policy "Admins can delete gallery" on public.gallery
  for delete to authenticated using (public.has_role(auth.uid(), 'admin'));

drop policy if exists "public insert page_views" on public.page_views;
create policy "public insert page_views" on public.page_views
  for insert to public with check (true);
drop policy if exists "Admins can read page_views" on public.page_views;
create policy "Admins can read page_views" on public.page_views
  for select to authenticated using (public.has_role(auth.uid(), 'admin'));

drop policy if exists "Admins can read site settings" on public.site_settings;
create policy "Admins can read site settings" on public.site_settings
  for select to authenticated using (public.has_role(auth.uid(), 'admin'));
drop policy if exists "Admins can insert site settings" on public.site_settings;
create policy "Admins can insert site settings" on public.site_settings
  for insert to authenticated with check (public.has_role(auth.uid(), 'admin'));
drop policy if exists "Admins can update site settings" on public.site_settings;
create policy "Admins can update site settings" on public.site_settings
  for update to authenticated using (public.has_role(auth.uid(), 'admin'))
  with check (public.has_role(auth.uid(), 'admin'));
drop policy if exists "Admins can delete site settings" on public.site_settings;
create policy "Admins can delete site settings" on public.site_settings
  for delete to authenticated using (public.has_role(auth.uid(), 'admin'));

drop policy if exists "Users can view their own roles" on public.user_roles;
create policy "Users can view their own roles" on public.user_roles
  for select to authenticated using (auth.uid() = user_id);
drop policy if exists "Admins can manage roles" on public.user_roles;
create policy "Admins can manage roles" on public.user_roles
  for all to authenticated using (public.has_role(auth.uid(), 'admin'))
  with check (public.has_role(auth.uid(), 'admin'));

-- ============================================================
-- STORAGE BUCKETS (image folders). Files themselves are not included;
-- existing image links keep pointing at the original storage host.
-- ============================================================
insert into storage.buckets (id, name, public) values
  ('gallery-images', 'gallery-images', true),
  ('offer-images', 'offer-images', true),
  ('site-assets', 'site-assets', true)
on conflict (id) do nothing;

drop policy if exists "Public read salon images" on storage.objects;
create policy "Public read salon images" on storage.objects
  for select using (bucket_id in ('gallery-images','offer-images','site-assets'));
drop policy if exists "Admins manage salon images" on storage.objects;
create policy "Admins manage salon images" on storage.objects
  for all to authenticated
  using (bucket_id in ('gallery-images','offer-images','site-assets') and public.has_role(auth.uid(), 'admin'))
  with check (bucket_id in ('gallery-images','offer-images','site-assets') and public.has_role(auth.uid(), 'admin'));
`;

/** Tables exported, in a safe import order. */
export const EXPORT_TABLES: { table: string; pk: string }[] = [
  { table: "user_roles", pk: "id" },
  { table: "site_settings", pk: "id" },
  { table: "services", pk: "id" },
  { table: "offers", pk: "id" },
  { table: "gallery", pk: "id" },
  { table: "appointments", pk: "id" },
  { table: "appointments_deleted", pk: "backup_id" },
  { table: "inquiries", pk: "id" },
  { table: "page_views", pk: "id" },
];
