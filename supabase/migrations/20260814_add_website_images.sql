create table if not exists public.website_images (
  key text primary key,
  storage_path text not null check (btrim(storage_path) <> ''),
  storage_bucket text not null default 'wedding-images' check (btrim(storage_bucket) <> ''),
  original_filename text not null check (btrim(original_filename) <> ''),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_set_updated_at_website_images on public.website_images;
create trigger trg_set_updated_at_website_images
  before update on public.website_images
  for each row execute function public.set_updated_at();

alter table public.website_images enable row level security;
drop policy if exists "website_images_admin_all" on public.website_images;
create policy "website_images_admin_all"
on public.website_images
for all
using (public.is_admin_user())
with check (public.is_admin_user());

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'wedding-images',
  'wedding-images',
  true,
  10485760,
  array['image/jpeg', 'image/png', 'image/webp']::text[]
)
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "wedding_images_public_read" on storage.objects;
create policy "wedding_images_public_read"
on storage.objects
for select
to public
using (bucket_id = 'wedding-images');

