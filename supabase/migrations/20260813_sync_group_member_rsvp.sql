-- Keep individual invitations valid while requiring group selections to belong
-- to that group's predefined members.
create or replace function public.validate_rsvp_business_rules()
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
    from public.guests
    where id = new.guest_id;
  end if;

  if new.wedding_id is null then
    raise exception 'guest must belong to a wedding';
  end if;

  if not exists (
    select 1
    from public.guests guest
    where guest.id = new.guest_id and guest.wedding_id = new.wedding_id
  ) then
    raise exception 'guest does not belong to the wedding for this RSVP';
  end if;

  select max_guests into guest_max
  from public.guests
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
      from public.invitation_groups invitation_group
      where invitation_group.guest_id = new.guest_id
    ) into has_invitation_group;

    if has_invitation_group then
      select count(*) into selected_member_count
      from public.invitation_group_members member
      join public.invitation_groups invitation_group on invitation_group.id = member.group_id
      where invitation_group.guest_id = new.guest_id
        and member.id = any(new.invited_guest_ids);

      if selected_member_count <> new.attending_count then
        raise exception 'Every RSVP attendee must belong to this invitation';
      end if;

      select array_agg(member.full_name order by array_position(new.invited_guest_ids, member.id))
      into selected_member_names
      from public.invitation_group_members member
      join public.invitation_groups invitation_group on invitation_group.id = member.group_id
      where invitation_group.guest_id = new.guest_id
        and member.id = any(new.invited_guest_ids);
    else
      select coalesce(nullif(concat_ws(' ', guest_name, family_name), ''), display_name)
      into individual_guest_name
      from public.guests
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

-- Persist each group member's attendance state whenever the group RSVP changes.
create or replace function public.synchronize_group_member_rsvp()
returns trigger as $$
begin
  update public.invitation_group_members member
  set
    rsvp_status = case
      when new.status = 'yes' and member.id = any(new.invited_guest_ids) then 'yes'
      else 'no'
    end,
    attending_count = case
      when new.status = 'yes' and member.id = any(new.invited_guest_ids) then 1
      else 0
    end
  from public.invitation_groups invitation_group
  where invitation_group.id = member.group_id
    and invitation_group.guest_id = new.guest_id;

  return new;
end;
$$ language plpgsql;

drop trigger if exists trg_synchronize_group_member_rsvp on public.rsvps;
create trigger trg_synchronize_group_member_rsvp
  after insert or update of status, invited_guest_ids on public.rsvps
  for each row execute function public.synchronize_group_member_rsvp();

-- Bring existing saved group RSVPs into the new per-member state.
update public.invitation_group_members member
set
  rsvp_status = case
    when rsvp.status = 'yes' and (
      member.id = any(rsvp.invited_guest_ids)
      or (
        cardinality(rsvp.invited_guest_ids) = 0
        and member.full_name = any(rsvp.guest_names)
      )
    ) then 'yes'
    when rsvp.id is not null then 'no'
    else 'pending'
  end,
  attending_count = case
    when rsvp.status = 'yes' and (
      member.id = any(rsvp.invited_guest_ids)
      or (
        cardinality(rsvp.invited_guest_ids) = 0
        and member.full_name = any(rsvp.guest_names)
      )
    ) then 1
    else 0
  end
from public.invitation_groups invitation_group
left join public.rsvps rsvp on rsvp.guest_id = invitation_group.guest_id
where invitation_group.id = member.group_id;