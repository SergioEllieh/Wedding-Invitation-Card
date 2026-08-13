-- ============================================================================
-- Wedding invitation schema
-- Initial database design for weddings, guests, rsvps, and wedding_photos.
-- ============================================================================

create extension if not exists "pgcrypto";

create table if not exists weddings (
  id uuid primary key default gen_random_uuid(),
  groom_name text not null,
  bride_name text not null,
  wedding_date date not null,
  invitation_message text,
  ceremony_name text,
  ceremony_date date,
  ceremony_time time,
  ceremony_address text,
  ceremony_map_url text,
  reception_name text,
  reception_date date,
  reception_time time,
  reception_address text,
  reception_map_url text,
  rsvp_deadline timestamptz,
  whish_phone_number text,
  theme text,
  background_music_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint weddings_names_not_blank
    check (btrim(groom_name) <> '' and btrim(bride_name) <> '')
);

create index if not exists weddings_wedding_date_idx on weddings (wedding_date);

create table if not exists guests (
  id uuid primary key default gen_random_uuid(),
  wedding_id uuid not null references weddings (id) on delete cascade,
  invite_slug text not null,
  guest_name text,
  family_name text,
  display_name text not null,
  phone text,
  invitation_message text,
  email text,
  max_guests integer not null default 1 check (max_guests > 0),
  invited_by text not null default 'bride' check (invited_by in ('bride', 'groom')),
  preferred_locale text check (preferred_locale in ('en', 'ar')),
  rsvp_status text not null default 'pending' check (rsvp_status in ('pending', 'yes', 'no')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint guests_invite_slug_not_blank check (btrim(invite_slug) <> ''),
  constraint guests_display_name_not_blank check (btrim(display_name) <> ''),
  constraint guests_wedding_invite_slug_unique unique (wedding_id, invite_slug)
);

create index if not exists guests_wedding_id_idx on guests (wedding_id);
create index if not exists guests_invite_slug_idx on guests (invite_slug);

-- Bring deployments created with the original guest schema forward to the
-- columns used by the invitation and admin APIs.
alter table guests add column if not exists invitation_message text;
alter table guests add column if not exists invited_by text;
alter table guests add column if not exists preferred_locale text;

update guests
set invited_by = 'bride'
where invited_by is null;

alter table guests alter column invited_by set default 'bride';
alter table guests alter column invited_by set not null;

do $$
begin
  if exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'guests'
      and column_name = 'preferred_language'
  ) then
    execute 'alter table public.guests alter column preferred_language drop not null';
    execute $migration$
      update public.guests
      set preferred_locale = preferred_language
      where preferred_locale is null and preferred_language in ('en', 'ar')
    $migration$;
  end if;

  if not exists (
    select 1
    from pg_constraint
    where conrelid = 'public.guests'::regclass
      and conname = 'guests_invited_by_check'
  ) then
    alter table public.guests
      add constraint guests_invited_by_check
      check (invited_by in ('bride', 'groom'));
  end if;

  if not exists (
    select 1
    from pg_constraint
    where conrelid = 'public.guests'::regclass
      and conname = 'guests_preferred_locale_check'
  ) then
    alter table public.guests
      add constraint guests_preferred_locale_check
      check (preferred_locale in ('en', 'ar'));
  end if;
end;
$$;

-- A group is one invitation (and therefore one invitation link) associated
-- with a primary guest record. Individual members remain visible to admins
-- without exposing group data through the public invitation API.
create table if not exists invitation_groups (
  id uuid primary key default gen_random_uuid(),
  wedding_id uuid not null references weddings (id) on delete cascade,
  guest_id uuid not null unique references guests (id) on delete cascade,
  label text not null check (btrim(label) <> ''),
  rsvp_mode text not null default 'group' check (rsvp_mode in ('group', 'individual')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists invitation_groups_wedding_id_idx on invitation_groups (wedding_id);

create table if not exists invitation_group_members (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references invitation_groups (id) on delete cascade,
  full_name text not null check (btrim(full_name) <> ''),
  rsvp_status text not null default 'pending' check (rsvp_status in ('pending', 'yes', 'no')),
  attending_count integer not null default 0 check (attending_count >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists invitation_group_members_group_id_idx
  on invitation_group_members (group_id);

create table if not exists rsvps (
  id uuid primary key default gen_random_uuid(),
  guest_id uuid not null references guests (id) on delete cascade,
  wedding_id uuid not null references weddings (id) on delete cascade,
  status text not null check (status in ('yes', 'no')),
  attending_count integer not null default 0 check (attending_count >= 0),
  guest_names text[] not null default '{}',
  invited_guest_ids uuid[] not null default '{}',
  message text,
  submitted_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint rsvps_one_response_per_guest unique (guest_id),
  constraint rsvps_guest_belongs_to_wedding check (
    exists (
      select 1
      from guests g
      where g.id = guest_id and g.wedding_id = wedding_id
    )
  )
);

create index if not exists rsvps_guest_id_idx on rsvps (guest_id);
create index if not exists rsvps_wedding_id_idx on rsvps (wedding_id);

alter table rsvps
  add column if not exists invited_guest_ids uuid[] not null default '{}';

create or replace function set_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

create or replace function validate_rsvp_business_rules()
returns trigger as $$
declare
  guest_max integer;
  selected_member_count integer;
  selected_member_names text[];
  has_invitation_group boolean;
  individual_guest_name text;
begin
  if new.guest_id is null then
    raise exception 'guest_id is required';
  end if;

  if new.wedding_id is null then
    select wedding_id into new.wedding_id
    from guests
    where id = new.guest_id;
  end if;

  if new.wedding_id is null then
    raise exception 'guest must belong to a wedding';
  end if;

  if not exists (
    select 1
    from guests g
    where g.id = new.guest_id and g.wedding_id = new.wedding_id
  ) then
    raise exception 'guest does not belong to the wedding for this RSVP';
  end if;

  select max_guests into guest_max
  from guests
  where id = new.guest_id;

  if new.status = 'no' and (
    new.attending_count <> 0
    or coalesce(cardinality(new.invited_guest_ids), 0) <> 0
    or coalesce(cardinality(new.guest_names), 0) <> 0
  ) then
    raise exception 'When RSVP status is no, attendees must be empty';
  end if;

  if new.status = 'yes' then
    if new.attending_count < 1 then
      raise exception 'When RSVP status is yes, attending_count must be at least 1';
    end if;

    if guest_max is null then
      raise exception 'Guest max_guests is missing';
    end if;

    if new.attending_count > guest_max then
      raise exception 'attending_count exceeds max_guests for this guest';
    end if;

    if coalesce(cardinality(new.invited_guest_ids), 0) <> new.attending_count then
      raise exception 'attending_count must equal the number of selected invited guests';
    end if;

    if cardinality(array(select distinct unnest(new.invited_guest_ids))) <> cardinality(new.invited_guest_ids) then
      raise exception 'An invited guest cannot be selected more than once';
    end if;

    select exists (
      select 1
      from invitation_groups invitation_group
      where invitation_group.guest_id = new.guest_id
    ) into has_invitation_group;

    if has_invitation_group then
      select count(*) into selected_member_count
      from invitation_group_members member
      join invitation_groups invitation_group on invitation_group.id = member.group_id
      where invitation_group.guest_id = new.guest_id
        and member.id = any(new.invited_guest_ids);

      if selected_member_count <> new.attending_count then
        raise exception 'Every RSVP attendee must belong to this invitation';
      end if;

      select array_agg(member.full_name order by array_position(new.invited_guest_ids, member.id))
      into selected_member_names
      from invitation_group_members member
      join invitation_groups invitation_group on invitation_group.id = member.group_id
      where invitation_group.guest_id = new.guest_id
        and member.id = any(new.invited_guest_ids);
    else
      select coalesce(nullif(concat_ws(' ', guest_name, family_name), ''), display_name)
      into individual_guest_name
      from guests
      where id = new.guest_id;

      if new.invited_guest_ids <> array[new.guest_id] then
        raise exception 'An individual RSVP must select its invited guest';
      end if;

      selected_member_names := array[individual_guest_name];
    end if;

    if new.guest_names <> selected_member_names then
      raise exception 'RSVP guest names must match the selected invited guests';
    end if;
  end if;

  if new.submitted_at is null then
    new.submitted_at = now();
  end if;

  new.updated_at = now();

  return new;
end;
$$ language plpgsql;

create or replace function synchronize_group_member_rsvp()
returns trigger as $$
begin
  update invitation_group_members member
  set
    rsvp_status = case
      when new.status = 'yes' and member.id = any(new.invited_guest_ids) then 'yes'
      else 'no'
    end,
    attending_count = case
      when new.status = 'yes' and member.id = any(new.invited_guest_ids) then 1
      else 0
    end
  from invitation_groups invitation_group
  where invitation_group.id = member.group_id
    and invitation_group.guest_id = new.guest_id;

  return new;
end;
$$ language plpgsql;

drop trigger if exists trg_set_updated_at_weddings on weddings;
create trigger trg_set_updated_at_weddings
  before update on weddings
  for each row execute function set_updated_at();

drop trigger if exists trg_set_updated_at_guests on guests;
create trigger trg_set_updated_at_guests
  before update on guests
  for each row execute function set_updated_at();

drop trigger if exists trg_set_updated_at_invitation_groups on invitation_groups;
create trigger trg_set_updated_at_invitation_groups
  before update on invitation_groups
  for each row execute function set_updated_at();

drop trigger if exists trg_set_updated_at_invitation_group_members on invitation_group_members;
create trigger trg_set_updated_at_invitation_group_members
  before update on invitation_group_members
  for each row execute function set_updated_at();

drop trigger if exists trg_validate_rsvp_business_rules on rsvps;
create trigger trg_validate_rsvp_business_rules
  before insert or update on rsvps
  for each row execute function validate_rsvp_business_rules();

drop trigger if exists trg_synchronize_group_member_rsvp on rsvps;
create trigger trg_synchronize_group_member_rsvp
  after insert or update of status, invited_guest_ids on rsvps
  for each row execute function synchronize_group_member_rsvp();

create table if not exists wedding_photos (
  id uuid primary key default gen_random_uuid(),
  wedding_id uuid not null references weddings (id) on delete cascade,
  storage_path text not null,
  alt_text text,
  display_order integer not null default 0 check (display_order >= 0),
  created_at timestamptz not null default now(),

  constraint wedding_photos_storage_path_not_blank check (btrim(storage_path) <> ''),
  constraint wedding_photos_unique_path_per_wedding unique (wedding_id, storage_path)
);

create index if not exists wedding_photos_wedding_id_idx on wedding_photos (wedding_id);
create index if not exists wedding_photos_wedding_order_idx on wedding_photos (wedding_id, display_order);

-- ---------------------------------------------------------------------------
-- RLS guidance for private admin data
-- ---------------------------------------------------------------------------
-- These tables are private and must not be publicly readable. In Supabase, grant
-- access by assigning a custom JWT claim such as `app_role = 'admin'` to the
-- approved administrator account(s), then enforce the policy below.
--
-- Example pattern:
--   - Supabase Auth user gets `raw_app_meta_data: { app_role: 'admin' }`
--   - OR a custom JWT claim is added by a secure server-side auth layer.
-- ---------------------------------------------------------------------------
create or replace function public.is_admin_user()
returns boolean
language sql
stable
as $$
  select coalesce((auth.jwt() ->> 'app_role') = 'admin', false);
$$;

alter table if exists weddings enable row level security;
alter table if exists guests enable row level security;
alter table if exists rsvps enable row level security;
alter table if exists wedding_photos enable row level security;
alter table if exists invitation_groups enable row level security;
alter table if exists invitation_group_members enable row level security;

drop policy if exists "weddings_admin_all" on weddings;
create policy "weddings_admin_all"
on public.weddings
for all
using (public.is_admin_user())
with check (public.is_admin_user());

drop policy if exists "guests_admin_all" on guests;
create policy "guests_admin_all"
on public.guests
for all
using (public.is_admin_user())
with check (public.is_admin_user());

drop policy if exists "rsvps_admin_all" on rsvps;
create policy "rsvps_admin_all"
on public.rsvps
for all
using (public.is_admin_user())
with check (public.is_admin_user());

drop policy if exists "wedding_photos_admin_all" on wedding_photos;
create policy "wedding_photos_admin_all"
on public.wedding_photos
for all
using (public.is_admin_user())
with check (public.is_admin_user());

drop policy if exists "invitation_groups_admin_all" on invitation_groups;
create policy "invitation_groups_admin_all"
on public.invitation_groups
for all
using (public.is_admin_user())
with check (public.is_admin_user());

drop policy if exists "invitation_group_members_admin_all" on invitation_group_members;
create policy "invitation_group_members_admin_all"
on public.invitation_group_members
for all
using (public.is_admin_user())
with check (public.is_admin_user());
