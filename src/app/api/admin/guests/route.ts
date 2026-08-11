import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAdminApiKey } from "@/lib/adminApi";
import { generateUniqueInviteSlug } from "@/lib/inviteSlug";
import { createServiceClient } from "@/lib/supabase/server";

const createGuestSchema = z.object({
  wedding_id: z.string().uuid(),
  display_name: z.string().min(1).max(200),
  guest_name: z.string().max(120).nullable().optional(),
  family_name: z.string().max(120).nullable().optional(),
  invitation_message: z.string().max(1000).nullable().optional(),
  max_guests: z.number().int().min(1).max(50).default(1),
  invited_by: z.enum(["bride", "groom"]),
  preferred_locale: z.enum(["en", "ar"]).nullable().optional(),
  invite_slug: z.string().min(1).max(200).optional(),
});

function isWeddingInviteSlugConflict(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const maybeError = error as { code?: string; details?: string | null };
  if (maybeError.code !== "23505") return false;
  return (maybeError.details ?? "").includes("(wedding_id, invite_slug)");
}

/**
 * POST /api/admin/guests
 * Admin-only guest creation with deterministic slug normalization and
 * wedding-scoped collision handling.
 */
export async function POST(request: NextRequest) {
  const unauthorized = requireAdminApiKey(request);
  if (unauthorized) return unauthorized;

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
