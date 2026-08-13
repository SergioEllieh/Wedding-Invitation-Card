-- Align legacy guest records with the columns used by the invitation and admin APIs.
alter table public.guests add column if not exists invitation_message text;
alter table public.guests add column if not exists invited_by text;
alter table public.guests add column if not exists preferred_locale text;

update public.guests
set invited_by = 'bride'
where invited_by is null;

alter table public.guests alter column invited_by set default 'bride';
alter table public.guests alter column invited_by set not null;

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