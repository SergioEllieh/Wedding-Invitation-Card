import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createServiceClient } from "@/lib/supabase/server";
import { sendRsvpNotification } from "@/lib/resend";
import type { Guest, Rsvp } from "@/lib/types";

const PUBLIC_GUEST_COLUMNS =
  "id, invite_slug, guest_name, family_name, display_name, invitation_message, max_guests, invited_by, preferred_locale, created_at";

const rsvpSchema = z.object({
  invite_slug: z.string().min(1),
  status: z.enum(["yes", "no"]),
  attending_count: z.number().int().min(0),
  guest_names: z.array(z.string().min(1)).max(50).default([]),
  message: z.string().max(1000).nullable().default(null),
});

/**
 * POST /api/rsvp — create or update the RSVP for the guest identified by
 * `invite_slug`. Upserts on `guest_id` so re-submitting edits the existing
 * row. `attending_count` is re-validated server-side against
 * `guests.max_guests` (never trust the client value) and the DB trigger
 * enforces it again as defense-in-depth.
 */
export async function POST(request: NextRequest) {
  const json = await request.json().catch(() => null);
  const parsed = rsvpSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid RSVP payload" }, { status: 400 });
  }

  const { invite_slug, status, attending_count, guest_names, message } = parsed.data;
  const supabase = createServiceClient();

  const { data: guest } = await supabase
    .from("guests")
    .select(PUBLIC_GUEST_COLUMNS)
    .eq("invite_slug", invite_slug)
    .maybeSingle<Guest>();

  if (!guest) {
    return NextResponse.json({ error: "Invitation not found" }, { status: 404 });
  }

  const finalCount = status === "no" ? 0 : attending_count;
  if (finalCount > guest.max_guests) {
    return NextResponse.json(
      { error: `attending_count exceeds max_guests (${guest.max_guests})` },
      { status: 422 }
    );
  }

  const { data: saved, error } = await supabase
    .from("rsvps")
    .upsert(
      {
        guest_id: guest.id,
        status,
        attending_count: finalCount,
        guest_names: status === "yes" ? guest_names : [],
        message,
      },
      { onConflict: "guest_id" }
    )
    .select("*")
    .single<Rsvp>();

  if (error || !saved) {
    return NextResponse.json({ error: "Failed to save RSVP" }, { status: 500 });
  }

  // Best-effort — never blocks the response to the guest.
  sendRsvpNotification(guest, saved).catch((err) => {
    console.error("RSVP notification email failed", err);
  });

  return NextResponse.json(saved);
}
