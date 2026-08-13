import { NextRequest, NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { getInvitedGuests } from "@/lib/supabase/invitation";
import type { Guest, Rsvp } from "@/lib/types";

const PUBLIC_GUEST_COLUMNS =
  "id, invite_slug, guest_name, family_name, display_name, invitation_message, max_guests, invited_by, created_at";

/**
 * GET /api/rsvp/[slug] — fetch the current RSVP state for a guest.
 * Used for client-side refresh; the initial page load already gets this
 * server-side in app/[locale]/[slug]/page.tsx.
 */
export async function GET(_request: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const supabase = createServiceClient();

  const { data: guest } = await supabase
    .from("guests")
    .select(PUBLIC_GUEST_COLUMNS)
    .eq("invite_slug", slug)
    .maybeSingle<Guest>();

  if (!guest) {
    return NextResponse.json({ error: "Invitation not found" }, { status: 404 });
  }

  const { data: rsvp } = await supabase
    .from("rsvps")
    .select("*")
    .eq("guest_id", guest.id)
    .maybeSingle<Rsvp>();

  const invitedGuests = await getInvitedGuests(guest);
  return NextResponse.json({ guest, invitedGuests, rsvp: rsvp ?? null });
}
