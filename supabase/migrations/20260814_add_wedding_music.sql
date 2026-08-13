alter table public.couple_settings
  add column if not exists music_path text,
  add column if not exists music_filename text;

-- Keep invitations created before Storage-backed music working. The sentinel
-- identifies the bundled file until an admin replaces or removes it.
update public.couple_settings
set music_path = 'legacy-static',
    music_filename = 'Wedding Music.mp3'
where music_path is null
  and music_filename is null;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'wedding-assets',
  'wedding-assets',
  true,
  26214400,
  array['audio/mpeg']::text[]
)
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

-- Guests may read the active asset; all writes are made through the
-- authenticated server endpoint using the Supabase service role.
drop policy if exists "wedding_assets_public_read" on storage.objects;
create policy "wedding_assets_public_read"
on storage.objects
for select
to public
using (bucket_id = 'wedding-assets');