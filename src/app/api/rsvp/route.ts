import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createServiceClient } from "@/lib/supabase/server";
import { getInvitedGuests } from "@/lib/supabase/invitation";
import { sendRsvpNotification } from "@/lib/resend";
import type { Guest, Rsvp } from "@/lib/types";

const PUBLIC_GUEST_COLUMNS =
  "id, invite_slug, guest_name, family_name, display_name, invitation_message, max_guests, invited_by, created_at";

const rsvpSchema = z.object({
  invite_slug: z.string().min(1),
  status: z.enum(["yes", "no"]),
  invited_guest_ids: z.array(z.string().uuid()).max(50).default([]),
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

  const { invite_slug, status, invited_guest_ids, message } = parsed.data;
  const supabase = createServiceClient();

  const { data: guest } = await supabase
    .from("guests")
    .select(PUBLIC_GUEST_COLUMNS)
    .eq("invite_slug", invite_slug)
    .maybeSingle<Guest>();

  if (!guest) {
    return NextResponse.json({ error: "Invitation not found" }, { status: 404 });
  }

  const invitedGuests = await getInvitedGuests(guest);
  const invitedGuestById = new Map(invitedGuests.map((invitedGuest) => [invitedGuest.id, invitedGuest]));
  const selectedGuestIds = status === "yes" ? invited_guest_ids : [];
  const uniqueSelectedGuestIds = new Set(selectedGuestIds);

  if (
    (status === "yes" && selectedGuestIds.length === 0) ||
    uniqueSelectedGuestIds.size !== selectedGuestIds.length ||
    selectedGuestIds.some((id) => !invitedGuestById.has(id))
  ) {
    return NextResponse.json({ error: "Selected attendees are not valid for this invitation" }, { status: 422 });
  }

  const selectedNames = selectedGuestIds.map((id) => invitedGuestById.get(id)!.full_name);
  const finalCount = selectedGuestIds.length;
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
        invited_guest_ids: selectedGuestIds,
        guest_names: selectedNames,
        message,
      },
      { onConflict: "guest_id" }
    )
    .select("*")
    .single<Rsvp>();

  if (error || !saved) {
    console.error("RSVP save error:", error);
    return NextResponse.json(
      { error: error?.message ?? "RSVP was not returned after saving" },
      { status: 500 }
    );
  }

  // Best-effort — never blocks the response to the guest.
  sendRsvpNotification(guest, saved).catch((err) => {
    console.error("RSVP notification email failed", err);
  });

  return NextResponse.json(saved);
}
