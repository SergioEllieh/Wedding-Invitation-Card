import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { createServiceClient, requireAdmin } from "@/lib/supabase/server";

const updateGroupSchema = z.object({
  label: z.string().min(1).max(200).optional(),
  rsvp_mode: z.enum(["group", "individual"]).optional(),
  members: z.array(z.string().min(1).max(200)).min(1).max(50).optional(),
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
    .select("id, guest_id")
    .eq("id", id)
    .maybeSingle<{ id: string; guest_id: string }>();

  if (groupError || !group) {
    return NextResponse.json({ error: "Invitation group not found" }, { status: 404 });
  }

  const updates = parsed.data;
  const groupUpdates: Record<string, unknown> = {};
  if (updates.label) groupUpdates.label = updates.label;
  if (updates.rsvp_mode) groupUpdates.rsvp_mode = updates.rsvp_mode;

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