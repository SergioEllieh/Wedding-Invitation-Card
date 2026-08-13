import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { normalizeRequiredInviteSlug } from "@/lib/inviteSlug";
import { createServiceClient, requireAdmin } from "@/lib/supabase/server";

const updateGroupSchema = z.object({
  label: z.string().min(1).max(200).optional(),
  rsvp_mode: z.enum(["group", "individual"]).optional(),
  members: z.array(z.string().min(1).max(200)).min(1).max(50).optional(),
  invite_slug: z.string().trim().min(1, "Invitation slug is required.").max(200).optional(),
});

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const parsed = updateGroupSchema.safeParse(await request.json().catch(() => null));
  if (!id || !parsed.success || Object.keys(parsed.data).length === 0) {
    return NextResponse.json({ error: "Invalid group update" }, { status: 400 });
  }

  const supabase = createServiceClient();
  const { data: group, error: groupError } = await supabase
    .from("invitation_groups")
    .select("id, guest_id, wedding_id")
    .eq("id", id)
    .maybeSingle<{ id: string; guest_id: string; wedding_id: string }>();

  if (groupError || !group) {
    return NextResponse.json({ error: "Invitation group not found" }, { status: 404 });
  }

  const updates = parsed.data;
  const groupUpdates: Record<string, unknown> = {};
  if (updates.label) groupUpdates.label = updates.label;
  if (updates.rsvp_mode) groupUpdates.rsvp_mode = updates.rsvp_mode;

  if (updates.invite_slug !== undefined) {
    const inviteSlug = normalizeRequiredInviteSlug(updates.invite_slug);
    if (!inviteSlug) {
      return NextResponse.json({ error: "Invitation slug must contain URL-safe characters." }, { status: 400 });
    }

    const { data: conflictingGuest, error: conflictError } = await supabase
      .from("guests")
      .select("id")
      .eq("wedding_id", group.wedding_id)
      .eq("invite_slug", inviteSlug)
      .neq("id", group.guest_id)
      .maybeSingle<{ id: string }>();

    if (conflictError) {
      console.error("Failed to validate group invitation slug", conflictError);
      return NextResponse.json({ error: "Failed to validate invitation slug" }, { status: 500 });
    }

    if (conflictingGuest) {
      return NextResponse.json(
        { error: "This invitation slug is already in use. Please choose another one." },
        { status: 409 }
      );
    }

    const { error: slugError } = await supabase
      .from("guests")
      .update({ invite_slug: inviteSlug })
      .eq("id", group.guest_id);
    if (slugError) {
      if (slugError.code === "23505") {
        return NextResponse.json(
          { error: "This invitation slug is already in use. Please choose another one." },
          { status: 409 }
        );
      }
      console.error("Failed to update group invitation slug", slugError);
      return NextResponse.json({ error: "Failed to update invitation slug" }, { status: 500 });
    }
  }

  if (Object.keys(groupUpdates).length > 0) {
    const { error } = await supabase.from("invitation_groups").update(groupUpdates).eq("id", id);
    if (error) {
      console.error("Failed to update invitation group", error);
      return NextResponse.json({ error: "Failed to update invitation group" }, { status: 500 });
    }

    if (updates.label) {
      const { error: guestError } = await supabase
        .from("guests")
        .update({ display_name: updates.label })
        .eq("id", group.guest_id);
      if (guestError) {
        console.error("Failed to update group display name", guestError);
        return NextResponse.json({ error: "Failed to update group display name" }, { status: 500 });
      }
    }
  }

  if (updates.members) {
    const { data: guest, error: guestError } = await supabase
      .from("guests")
      .select("max_guests")
      .eq("id", group.guest_id)
      .maybeSingle<{ max_guests: number }>();

    if (guestError || !guest) {
      return NextResponse.json({ error: "Invitation guest not found" }, { status: 404 });
    }

    if (updates.members.length !== guest.max_guests) {
      return NextResponse.json(
        { error: "The maximum guest count must match the number of named members" },
        { status: 400 }
      );
    }

    const { error: deleteError } = await supabase
      .from("invitation_group_members")
      .delete()
      .eq("group_id", id);
    if (deleteError) {
      console.error("Failed to replace group members", deleteError);
      return NextResponse.json({ error: "Failed to replace group members" }, { status: 500 });
    }

    const { error: insertError } = await supabase.from("invitation_group_members").insert(
      updates.members.map((full_name) => ({ group_id: id, full_name }))
    );
    if (insertError) {
      console.error("Failed to save group members", insertError);
      return NextResponse.json({ error: "Failed to save group members" }, { status: 500 });
    }
  }

  return NextResponse.json({ ok: true });
}