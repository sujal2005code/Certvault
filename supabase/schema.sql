-- CertVault database setup
-- Run this entire file in Supabase Dashboard > SQL Editor.
-- Public gallery is read-only. Authenticated users can manage records.
-- IMPORTANT: Disable public sign-ups in Supabase Authentication settings.
-- Create your own admin user manually in Authentication > Users.

create extension if not exists pgcrypto;

create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.admin_users (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

alter table public.admin_users enable row level security;
revoke all on public.admin_users from anon, authenticated;

create or replace function public.is_certvault_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.admin_users where user_id = auth.uid());
$$;

revoke all on function public.is_certvault_admin() from public;
grant execute on function public.is_certvault_admin() to anon, authenticated;

create table if not exists public.certificates (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  category_id uuid not null references public.categories(id) on delete restrict,
  issuer text not null,
  issue_date date,
  description text not null,
  file_path text not null,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists certificates_category_id_idx on public.certificates(category_id);
create index if not exists certificates_sort_order_idx on public.certificates(sort_order);

alter table public.categories enable row level security;
alter table public.certificates enable row level security;

drop policy if exists "Public can read categories" on public.categories;
create policy "Public can read categories"
on public.categories for select
to anon, authenticated
using (true);

drop policy if exists "Authenticated admins manage categories" on public.categories;
create policy "Authenticated admins manage categories"
on public.categories for all
to authenticated
using (public.is_certvault_admin())
with check (public.is_certvault_admin());

drop policy if exists "Public can read certificates" on public.certificates;
create policy "Public can read certificates"
on public.certificates for select
to anon, authenticated
using (true);

drop policy if exists "Authenticated admins manage certificates" on public.certificates;
create policy "Authenticated admins manage certificates"
on public.certificates for all
to authenticated
using (public.is_certvault_admin())
with check (public.is_certvault_admin());

-- Public bucket: the certificates are intentionally public.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('cert-pdfs', 'cert-pdfs', true, 20971520, array['application/pdf'])
on conflict (id) do update
set public = true, file_size_limit = 20971520, allowed_mime_types = array['application/pdf'];

drop policy if exists "Public can view certificate PDFs" on storage.objects;
create policy "Public can view certificate PDFs"
on storage.objects for select
to anon, authenticated
using (bucket_id = 'cert-pdfs');

drop policy if exists "Authenticated admins upload certificate PDFs" on storage.objects;
create policy "Authenticated admins upload certificate PDFs"
on storage.objects for insert
to authenticated
with check (bucket_id = 'cert-pdfs' and public.is_certvault_admin());

drop policy if exists "Authenticated admins update certificate PDFs" on storage.objects;
create policy "Authenticated admins update certificate PDFs"
on storage.objects for update
to authenticated
using (bucket_id = 'cert-pdfs' and public.is_certvault_admin())
with check (bucket_id = 'cert-pdfs' and public.is_certvault_admin());

drop policy if exists "Authenticated admins delete certificate PDFs" on storage.objects;
create policy "Authenticated admins delete certificate PDFs"
on storage.objects for delete
to authenticated
using (bucket_id = 'cert-pdfs' and public.is_certvault_admin());

insert into public.categories (name, slug, sort_order)
values
  ('Cybersecurity', 'cybersecurity', 0),
  ('Cloud & DevOps', 'cloud-devops', 1),
  ('Networking', 'networking', 2),
  ('Programming & Development', 'programming-development', 3),
  ('Professional Training & Internships', 'professional-training-internships', 4)
on conflict (slug) do nothing;
