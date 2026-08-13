import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { generateUniqueInviteSlug, normalizeRequiredInviteSlug } from "@/lib/inviteSlug";
import { createServiceClient, requireAdmin } from "@/lib/supabase/server";

const createGuestSchema = z.object({
  wedding_id: z.string().uuid(),
  display_name: z.string().min(1).max(200),
  guest_name: z.string().max(120).nullable().optional(),
  family_name: z.string().max(120).nullable().optional(),
  phone: z.string().max(50).nullable().optional(),
  invitation_message: z.string().max(1000).nullable().optional(),
  max_guests: z.number().int().min(1).max(50).default(1),
  invited_by: z.enum(["bride", "groom"]),
  invite_slug: z.string().trim().min(1, "Invitation slug is required.").max(200),
});

type AdminGuest = {
  id: string;
  wedding_id: string;
  invite_slug: string;
  guest_name: string | null;
  family_name: string | null;
  display_name: string;
  phone: string | null;
  max_guests: number;
  invited_by: "bride" | "groom";
};

type AdminRsvp = {
  guest_id: string;
  status: "yes" | "no";
  attending_count: number;
  invited_guest_ids: string[];
  guest_names: string[];
  message: string | null;
};

type InvitationGroup = {
  id: string;
  guest_id: string;
  label: string;
  rsvp_mode: "group" | "individual";
};

type InvitationGroupMember = {
  id: string;
  group_id: string;
  full_name: string;
  rsvp_status: "pending" | "yes" | "no";
  attending_count: number;
};

type AdminEntry = AdminGuest & {
  member_id: string | null;
  rsvp: Pick<AdminRsvp, "status" | "attending_count"> | null;
  group: (InvitationGroup & { members: InvitationGroupMember[] }) | null;
};

type AdminMessage = {
  id: string;
  display_name: string;
  status: "yes" | "no";
  message: string;
};

function isWeddingInviteSlugConflict(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const maybeError = error as { code?: string; details?: string | null };
  if (maybeError.code !== "23505") return false;
  return (maybeError.details ?? "").includes("(wedding_id, invite_slug)");
}

export async function GET() {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const supabase = createServiceClient();
  const { data: guests, error: guestsError } = await supabase
    .from("guests")
    .select("id, wedding_id, invite_slug, guest_name, family_name, display_name, phone, max_guests, invited_by")
    .order("display_name")
    .returns<AdminGuest[]>();

  if (guestsError || !guests) {
    console.error("Failed to load admin guests", guestsError);
    return NextResponse.json({ error: "Failed to load guests" }, { status: 500 });
  }

  const guestIds = guests.map((guest) => guest.id);
  const [{ data: rsvps, error: rsvpsError }, { data: groups, error: groupsError }] =
    await Promise.all([
      guestIds.length
        ? supabase.from("rsvps").select("guest_id, status, attending_count, invited_guest_ids, guest_names, message").in("guest_id", guestIds).returns<AdminRsvp[]>()
        : Promise.resolve({ data: [] as AdminRsvp[], error: null }),
      guestIds.length
        ? supabase.from("invitation_groups").select("id, guest_id, label, rsvp_mode").in("guest_id", guestIds).returns<InvitationGroup[]>()
        : Promise.resolve({ data: [] as InvitationGroup[], error: null }),
    ]);

  if (rsvpsError || groupsError) {
    console.error("Failed to load admin guest details", rsvpsError ?? groupsError);
    return NextResponse.json({ error: "Failed to load guest details" }, { status: 500 });
  }

  const groupIds = (groups ?? []).map((group) => group.id);
  const { data: members, error: membersError } = groupIds.length
    ? await supabase
        .from("invitation_group_members")
        .select("id, group_id, full_name, rsvp_status, attending_count")
        .in("group_id", groupIds)
        .order("created_at")
        .returns<InvitationGroupMember[]>()
    : { data: [] as InvitationGroupMember[], error: null };

  if (membersError) {
    console.error("Failed to load group members", membersError);
    return NextResponse.json({ error: "Failed to load group members" }, { status: 500 });
  }

  const rsvpByGuestId = new Map((rsvps ?? []).map((rsvp) => [rsvp.guest_id, rsvp]));
  const groupByGuestId = new Map((groups ?? []).map((group) => [group.guest_id, group]));
  const membersByGroupId = new Map<string, InvitationGroupMember[]>();
  for (const member of members ?? []) {
    const groupMembers = membersByGroupId.get(member.group_id) ?? [];
    groupMembers.push(member);
    membersByGroupId.set(member.group_id, groupMembers);
  }

  const entries = guests.flatMap<AdminEntry>((guest) => {
    const group = groupByGuestId.get(guest.id);
    const rsvp = rsvpByGuestId.get(guest.id) ?? null;
    if (!group) {
      return [{ ...guest, member_id: null, rsvp, group: null }];
    }

    const groupMembers = membersByGroupId.get(group.id) ?? [];
    const selectedMemberIds = new Set(rsvp?.invited_guest_ids ?? []);
    const selectedMemberNames = new Set(rsvp?.guest_names ?? []);
    return groupMembers.map((member) => ({
      ...guest,
      member_id: member.id,
      display_name: member.full_name,
      rsvp:
        !rsvp
          ? null
          : {
              status:
                rsvp.status === "yes" &&
                (selectedMemberIds.has(member.id) ||
                  (selectedMemberIds.size === 0 && selectedMemberNames.has(member.full_name)))
                  ? "yes"
                  : "no",
              attending_count:
                rsvp.status === "yes" &&
                (selectedMemberIds.has(member.id) ||
                  (selectedMemberIds.size === 0 && selectedMemberNames.has(member.full_name)))
                  ? 1
                  : 0,
            },
      group: { ...group, members: groupMembers },
    }));
  });

  const messages = guests.flatMap<AdminMessage>((guest) => {
    const rsvp = rsvpByGuestId.get(guest.id);
    const message = rsvp?.message?.trim();
    if (!rsvp || !message) return [];

    const group = groupByGuestId.get(guest.id);
    return [{
      id: guest.id,
      display_name: group?.label ?? guest.display_name,
      status: rsvp.status,
      message,
    }];
  });

  const overview = entries.reduce<{
    totalInvited: number;
    confirmed: number;
    declined: number;
    pending: number;
    expectedAttendees: number;
  }>(
    (totals, entry) => {
      totals.totalInvited += 1;
      if (!entry.rsvp) totals.pending += 1;
      else if (entry.rsvp.status === "yes") {
        totals.confirmed += 1;
        totals.expectedAttendees += 1;
      } else {
        totals.declined += 1;
      }
      return totals;
    },
    { totalInvited: 0, confirmed: 0, declined: 0, pending: 0, expectedAttendees: 0 }
  );

  return NextResponse.json({ entries, messages, overview });
}

/**
 * POST /api/admin/guests
 * Admin-only guest creation with deterministic slug normalization and
 * wedding-scoped collision handling.
 */
export async function POST(request: NextRequest) {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const json = await request.json().catch(() => null);
  const parsed = createGuestSchema.safeParse(json);
  if (!parsed.success) {
    if (parsed.error.issues.some((issue) => issue.path.includes("invite_slug"))) {
      return NextResponse.json({ error: "Invitation slug is required." }, { status: 400 });
    }
    return NextResponse.json({ error: "Invalid guest payload" }, { status: 400 });
  }

  const {
    wedding_id,
    display_name,
    guest_name,
    family_name,
    phone,
    invitation_message,
    max_guests,
    invited_by,
    invite_slug,
  } = parsed.data;

  const slugSource = normalizeRequiredInviteSlug(invite_slug);
  if (!slugSource) {
    return NextResponse.json({ error: "Invitation slug must contain URL-safe characters." }, { status: 400 });
  }
  const supabase = createServiceClient();

  for (let attempt = 0; attempt < 8; attempt += 1) {
    const resolvedInviteSlug = await generateUniqueInviteSlug({
      supabase,
      weddingId: wedding_id,
      source: slugSource,
    });

    const { data: created, error } = await supabase
      .from("guests")
      .insert({
        wedding_id,
        invite_slug: resolvedInviteSlug,
        display_name,
        guest_name: guest_name ?? null,
        family_name: family_name ?? null,
        phone: phone ?? null,
        invitation_message: invitation_message ?? null,
        max_guests,
        invited_by,
        preferred_locale: "en",
      })
      .select("*")
      .single();

    if (!error && created) {
      return NextResponse.json({ guest: created }, { status: 201 });
    }

    if (!isWeddingInviteSlugConflict(error)) {
      console.error("Failed to create guest", error);
      return NextResponse.json({ error: "Failed to create guest" }, { status: 500 });
    }
  }

  return NextResponse.json(
    { error: "Unable to create a unique invitation slug for this wedding" },
    { status: 409 }
  );
}
