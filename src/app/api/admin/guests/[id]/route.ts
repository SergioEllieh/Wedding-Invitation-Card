import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { generateUniqueInviteSlug, normalizeRequiredInviteSlug } from "@/lib/inviteSlug";
import { createServiceClient, requireAdmin } from "@/lib/supabase/server";

const updateGuestSchema = z
  .object({
    wedding_id: z.string().uuid().optional(),
    display_name: z.string().min(1).max(200).optional(),
    guest_name: z.string().max(120).nullable().optional(),
    family_name: z.string().max(120).nullable().optional(),
    phone: z.string().max(50).nullable().optional(),
    invitation_message: z.string().max(1000).nullable().optional(),
    max_guests: z.number().int().min(1).max(50).optional(),
    invited_by: z.enum(["bride", "groom"]).optional(),
    invite_slug: z.string().trim().min(1, "Invitation slug is required.").max(200).optional(),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: "At least one field must be provided",
  });

interface AdminGuestRecord {
  id: string;
  wedding_id: string;
  invite_slug: string;
}

/**
 * PATCH /api/admin/guests/[id]
 * Admin-only guest updates, including manual slug edits with collision-safe
 * wedding-scoped uniqueness.
 */
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  if (!id) {
    return NextResponse.json({ error: "Guest id is required" }, { status: 400 });
  }

  const json = await request.json().catch(() => null);
  const parsed = updateGuestSchema.safeParse(json);
  if (!parsed.success) {
    if (parsed.error.issues.some((issue) => issue.path.includes("invite_slug"))) {
      return NextResponse.json({ error: "Invitation slug is required." }, { status: 400 });
    }
    return NextResponse.json({ error: "Invalid guest update payload" }, { status: 400 });
  }

  const updates = parsed.data;
  const supabase = createServiceClient();

  const { data: existing, error: existingError } = await supabase
    .from("guests")
    .select("id, wedding_id, invite_slug")
    .eq("id", id)
    .maybeSingle<AdminGuestRecord>();

  if (existingError) {
    console.error("Failed to load guest for update", existingError);
    return NextResponse.json({ error: "Failed to load guest" }, { status: 500 });
  }

  if (!existing) {
    return NextResponse.json({ error: "Guest not found" }, { status: 404 });
  }

  const targetWeddingId = updates.wedding_id ?? existing.wedding_id;
  const updatePayload: Record<string, unknown> = { ...updates };

  if (Object.prototype.hasOwnProperty.call(updates, "invite_slug")) {
    const slugSource = normalizeRequiredInviteSlug(updates.invite_slug ?? "");
    if (!slugSource) {
      return NextResponse.json({ error: "Invitation slug must contain URL-safe characters." }, { status: 400 });
    }

    const resolvedInviteSlug = await generateUniqueInviteSlug({
      supabase,
      weddingId: targetWeddingId,
      source: slugSource,
      excludeGuestId: existing.id,
    });
    updatePayload.invite_slug = resolvedInviteSlug;
  }

  const { data: updated, error: updateError } = await supabase
    .from("guests")
    .update(updatePayload)
    .eq("id", id)
    .select("*")
    .single();

  if (updateError || !updated) {
    console.error("Failed to update guest", updateError);
    return NextResponse.json({ error: "Failed to update guest" }, { status: 500 });
  }

  return NextResponse.json({ guest: updated });
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  if (!id) {
    return NextResponse.json({ error: "Guest id is required" }, { status: 400 });
  }

  const supabase = createServiceClient();
  const { error } = await supabase.from("guests").delete().eq("id", id);
  if (error) {
    console.error("Failed to delete guest", error);
    return NextResponse.json({ error: "Failed to delete guest" }, { status: 500 });
  }

  return new NextResponse(null, { status: 204 });
}
