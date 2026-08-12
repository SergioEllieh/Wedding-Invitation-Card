import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { generateUniqueInviteSlug } from "@/lib/inviteSlug";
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
  preferred_locale: z.enum(["en", "ar"]).nullable().optional(),
  invite_slug: z.string().min(1).max(200).optional(),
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
  preferred_locale: "en" | "ar" | null;
};

type AdminRsvp = {
  guest_id: string;
  status: "yes" | "no";
  attending_count: number;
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
    .select("id, wedding_id, invite_slug, guest_name, family_name, display_name, phone, max_guests, invited_by, preferred_locale")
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
        ? supabase.from("rsvps").select("guest_id, status, attending_count").in("guest_id", guestIds).returns<AdminRsvp[]>()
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

  const entries = guests.map((guest) => {
    const group = groupByGuestId.get(guest.id);
    return {
      ...guest,
      rsvp: rsvpByGuestId.get(guest.id) ?? null,
      group: group ? { ...group, members: membersByGroupId.get(group.id) ?? [] } : null,
    };
  });

  const overview = entries.reduce(
    (totals, entry) => {
      totals.totalInvited += entry.max_guests;
      if (!entry.rsvp) totals.pending += 1;
      else if (entry.rsvp.status === "yes") {
        totals.confirmed += 1;
        totals.expectedAttendees += entry.rsvp.attending_count;
      } else {
        totals.declined += 1;
      }
      return totals;
    },
    { totalInvited: 0, confirmed: 0, declined: 0, pending: 0, expectedAttendees: 0 }
  );

  return NextResponse.json({ entries, overview });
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
    preferred_locale,
    invite_slug,
  } = parsed.data;

  const slugSource = invite_slug?.trim() || display_name;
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
        preferred_locale: preferred_locale ?? null,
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
