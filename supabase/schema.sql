-- ============================================================================
-- Wedding invitation platform — Supabase / PostgreSQL schema
-- Run in the Supabase SQL editor, or via `supabase db push`.
-- ============================================================================

create extension if not exists "pgcrypto";

-- ----------------------------------------------------------------------------
-- Migration: guests.slug -> guests.invite_slug (idempotent, safe to re-run).
-- Predates the personalized-slug feature; existing installs had `slug`.
-- ----------------------------------------------------------------------------
do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_name = 'guests' and column_name = 'slug'
  ) and not exists (
    select 1 from information_schema.columns
    where table_name = 'guests' and column_name = 'invite_slug'
  ) then
    alter table guests rename column slug to invite_slug;
  end if;
end $$;

drop index if exists guests_slug_idx;

-- ----------------------------------------------------------------------------
-- couple_settings: singleton-ish table holding global wedding info.
-- Holds BOTH Whish numbers; the app picks the right one per guest at render
-- time via guests.invited_by. Numbers are just display strings — no payment
-- credentials are ever stored here.
-- ----------------------------------------------------------------------------
create table if not exists couple_settings (
  id uuid primary key default gen_random_uuid(),
  bride_name text not null,
  groom_name text not null,
  wedding_date timestamptz not null,
  couple_photo_path text,
  bride_whish_phone text,
  groom_whish_phone text,
  closing_message text,
  created_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- guests: one row per invited guest/family. `invite_slug` is the public,
-- human-readable, URL-friendly slug (e.g. "nemer-ellieh") used in the
-- invitation URL (/invite/<invite_slug>) — chosen deliberately over a random
-- token so links are memorable and identify the guest/family by name.
-- `guest_name`/`family_name` are optional structured parts kept for search
-- and admin purposes; `display_name` is the single rendered greeting name
-- (e.g. "Nemer Ellieh & Family") and is what the UI actually shows.
-- `invited_by` drives the bride/groom split logic (Whish number, styling, etc).
-- ----------------------------------------------------------------------------
create table if not exists guests (
  id uuid primary key default gen_random_uuid(),
  wedding_id uuid not null references couple_settings (id) on delete cascade,
  invite_slug text not null,
  guest_name text,
  family_name text,
  display_name text not null,
  invitation_message text,
  max_guests integer not null default 1 check (max_guests > 0),
  invited_by text not null check (invited_by in ('bride', 'groom')),
  preferred_locale text check (preferred_locale in ('en', 'ar')),
  created_at timestamptz not null default now()
);

alter table guests add column if not exists wedding_id uuid references couple_settings (id) on delete cascade;
alter table guests add column if not exists guest_name text;
alter table guests add column if not exists family_name text;

update guests
set wedding_id = (
  select id
  from couple_settings
  order by created_at asc
  limit 1
)
where wedding_id is null
  and exists (select 1 from couple_settings);

do $$
begin
  if exists (
    select 1
    from information_schema.columns
    where table_name = 'guests'
      and column_name = 'wedding_id'
      and is_nullable = 'YES'
  ) and not exists (
    select 1 from guests where wedding_id is null
  ) then
    alter table guests alter column wedding_id set not null;
  end if;
end $$;

alter table guests drop constraint if exists guests_invite_slug_key;

drop index if exists guests_invite_slug_idx;
create index if not exists guests_invite_slug_idx on guests (invite_slug);

create unique index if not exists guests_wedding_invite_slug_uidx
  on guests (wedding_id, invite_slug);

-- ----------------------------------------------------------------------------
-- rsvps: one row per guest (1:1). Upserted on submit so the guest can edit
-- their response later. `attending_count` is enforced <= guests.max_guests
-- at the application layer (see /src/app/api/rsvp/route.ts) and mirrored
-- here with a trigger as a defense-in-depth check.
-- ----------------------------------------------------------------------------
create table if not exists rsvps (
  id uuid primary key default gen_random_uuid(),
  guest_id uuid not null references guests (id) on delete cascade unique,
  status text not null default 'pending' check (status in ('pending', 'yes', 'no')),
  attending_count integer not null default 0 check (attending_count >= 0),
  guest_names text[],
  message text,
  responded_at timestamptz,
  updated_at timestamptz not null default now()
);

create or replace function enforce_attending_count_within_max()
returns trigger as $$
declare
  guest_max integer;
begin
  select max_guests into guest_max from guests where id = new.guest_id;

  if new.status = 'no' then
    new.attending_count := 0;
  elsif new.attending_count > guest_max then
    raise exception 'attending_count (%) exceeds max_guests (%) for guest %', new.attending_count, guest_max, new.guest_id;
  end if;

  new.updated_at := now();
  if new.status in ('yes', 'no') and new.responded_at is null then
    new.responded_at := now();
  end if;

  return new;
end;
$$ language plpgsql;

drop trigger if exists trg_enforce_attending_count on rsvps;
create trigger trg_enforce_attending_count
  before insert or update on rsvps
  for each row execute function enforce_attending_count_within_max();

-- ----------------------------------------------------------------------------
-- wedding_events: ceremony + reception (extensible to more, e.g. after-party).
-- ----------------------------------------------------------------------------
create table if not exists wedding_events (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('ceremony', 'reception')),
  name text not null,
  starts_at timestamptz not null,
  venue_name text not null,
  address text not null,
  maps_url text not null
);

-- ----------------------------------------------------------------------------
-- gallery_images: metadata only — actual files live in Supabase Storage
-- bucket `gallery` (see README for bucket + policy setup).
-- ----------------------------------------------------------------------------
create table if not exists gallery_images (
  id uuid primary key default gen_random_uuid(),
  storage_path text not null,
  alt_text text,
  sort_order integer not null default 0
);

-- ============================================================================
-- Row Level Security
-- Guests are looked up by an unguessable slug via the server (service role
-- or a narrowly-scoped RPC), never queried directly with the anon key using
-- arbitrary filters. Public read is limited to what the invitation page
-- needs; writes to `rsvps` go through the API route, which uses the service
-- role key server-side so it can validate against `guests.max_guests`.
-- ============================================================================

alter table couple_settings enable row level security;
alter table guests enable row level security;
alter table rsvps enable row level security;
alter table wedding_events enable row level security;
alter table gallery_images enable row level security;

drop policy if exists "couple_settings readable by anyone" on couple_settings;
create policy "couple_settings readable by anyone" on couple_settings
  for select using (true);

drop policy if exists "wedding_events readable by anyone" on wedding_events;
create policy "wedding_events readable by anyone" on wedding_events
  for select using (true);

drop policy if exists "gallery_images readable by anyone" on gallery_images;
create policy "gallery_images readable by anyone" on gallery_images
  for select using (true);

-- guests + rsvps: no public policies. All access goes through server-side
-- routes using the SUPABASE_SERVICE_ROLE_KEY (see src/lib/supabase/server.ts),
-- so the anon key can never enumerate or filter guests/rsvps directly —
-- invite_slug lookups and max_guests validation only ever happen server-side.
