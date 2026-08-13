import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { normalizeRequiredInviteSlug } from "@/lib/inviteSlug";
import { createServiceClient, requireAdmin } from "@/lib/supabase/server";

function logSupabaseError(operation: string, error: unknown) {
  const supabaseError = error as
    | { message?: string; details?: string; hint?: string; code?: string }
    | null;
  console.error(operation, {
    message: supabaseError?.message,
    details: supabaseError?.details,
    hint: supabaseError?.hint,
    code: supabaseError?.code,
  });
}

const groupSchema = z
  .object({
    wedding_id: z.string().uuid(),
    label: z.string().min(1).max(200),
    guest_name: z.string().max(120).nullable().optional(),
    family_name: z.string().max(120).nullable().optional(),
    phone: z.string().max(50).nullable().optional(),
    max_guests: z.number().int().min(1).max(50),
    invited_by: z.enum(["bride", "groom"]),
    invite_slug: z.string().trim().min(1, "Invitation slug is required.").max(200),
    rsvp_mode: z.enum(["group", "individual"]).default("group"),
    members: z.array(z.string().min(1).max(200)).min(1).max(50),
  })
  .refine((group) => group.members.length === group.max_guests, {
    message: "The maximum guest count must match the number of named members",
    path: ["members"],
  });

export async function POST(request: NextRequest) {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const json = await request.json().catch(() => null);
  const parsed = groupSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid invitation group" }, { status: 400 });
  }

  const data = parsed.data;
  const inviteSlug = normalizeRequiredInviteSlug(data.invite_slug);
  if (!inviteSlug) {
    return NextResponse.json({ error: "Invitation slug must contain URL-safe characters." }, { status: 400 });
  }

  const supabase = createServiceClient();
  const { data: conflictingGuest, error: conflictError } = await supabase
    .from("guests")
    .select("id")
    .eq("wedding_id", data.wedding_id)
    .eq("invite_slug", inviteSlug)
    .maybeSingle<{ id: string }>();

  if (conflictError) {
    logSupabaseError("Failed to validate group invitation slug", conflictError);
    return NextResponse.json({ error: "Failed to validate invitation slug" }, { status: 500 });
  }

  if (conflictingGuest) {
    return NextResponse.json(
      { error: "This invitation slug is already in use. Please choose another one." },
      { status: 409 }
    );
  }

  const { data: guest, error: guestError } = await supabase
    .from("guests")
    .insert({
      wedding_id: data.wedding_id,
      invite_slug: inviteSlug,
      display_name: data.label,
      guest_name: data.guest_name ?? null,
      family_name: data.family_name ?? null,
      phone: data.phone ?? null,
      max_guests: data.max_guests,
      invited_by: data.invited_by,
      preferred_locale: "en",
    })
    .select("id, invite_slug")
    .single<{ id: string; invite_slug: string }>();

  if (guestError || !guest) {
    if ((guestError as { code?: string } | null)?.code === "23505") {
      return NextResponse.json(
        { error: "This invitation slug is already in use. Please choose another one." },
        { status: 409 }
      );
    }
    logSupabaseError("Failed to create group invitation", guestError);
    return NextResponse.json({ error: "Failed to create group invitation" }, { status: 500 });
  }

  const { data: group, error: groupError } = await supabase
    .from("invitation_groups")
    .insert({
      wedding_id: data.wedding_id,
      guest_id: guest.id,
      label: data.label,
      rsvp_mode: data.rsvp_mode,
    })
    .select("id")
    .single<{ id: string }>();

  if (groupError || !group) {
    await supabase.from("guests").delete().eq("id", guest.id);
    logSupabaseError("Failed to create invitation group", groupError);
    return NextResponse.json({ error: "Failed to create invitation group" }, { status: 500 });
  }

  const { error: membersError } = await supabase.from("invitation_group_members").insert(
    data.members.map((full_name) => ({ group_id: group.id, full_name }))
  );

  if (membersError) {
    await supabase.from("guests").delete().eq("id", guest.id);
    logSupabaseError("Failed to create group members", membersError);
    return NextResponse.json({ error: "Failed to create group members" }, { status: 500 });
  }

  return NextResponse.json({ id: group.id, guest_id: guest.id, invite_slug: guest.invite_slug }, { status: 201 });
}