create table if not exists public.wedding_content (
  couple_settings_id uuid primary key references public.couple_settings(id) on delete cascade,
  content jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.wedding_content enable row level security;
drop policy if exists "Admins manage wedding content" on public.wedding_content;
create policy "Admins manage wedding content" on public.wedding_content
  for all using (public.is_admin_user()) with check (public.is_admin_user());