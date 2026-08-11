import "server-only";
import { createServiceClient } from "@/lib/supabase/server";
import type { CoupleSettings, GalleryImage, Guest, Rsvp, WeddingEvent } from "@/lib/types";

const PUBLIC_GUEST_COLUMNS =
  "id, invite_slug, guest_name, family_name, display_name, invitation_message, max_guests, invited_by, preferred_locale, created_at";

export interface InvitationData {
  guest: Guest;
  rsvp: Rsvp | null;
  events: WeddingEvent[];
  couple: CoupleSettings;
  gallery: GalleryImage[];
}

/**
 * Server-side lookup by `invite_slug` — the single source of truth for
 * resolving a personalized invitation link. Used by both the canonical
 * /invite/[slug] route and the locale-prefixed /[locale]/[slug] route.
 * Returns null if the guest or the (singleton) wedding info doesn't exist.
 */
export async function getInvitationData(inviteSlug: string): Promise<InvitationData | null> {
  const supabase = createServiceClient();

  const { data: guest } = await supabase
    .from("guests")
    .select(PUBLIC_GUEST_COLUMNS)
    .eq("invite_slug", inviteSlug)
    .maybeSingle<Guest>();

  if (!guest) return null;

  const [{ data: rsvp }, { data: events }, { data: couple }, { data: gallery }] =
    await Promise.all([
      supabase.from("rsvps").select("*").eq("guest_id", guest.id).maybeSingle<Rsvp>(),
      supabase.from("wedding_events").select("*").order("starts_at").returns<WeddingEvent[]>(),
      supabase.from("couple_settings").select("*").limit(1).maybeSingle<CoupleSettings>(),
      supabase
        .from("gallery_images")
        .select("*")
        .order("sort_order")
        .returns<GalleryImage[]>(),
    ]);

  if (!couple) return null;

  return {
    guest,
    rsvp: rsvp ?? null,
    events: events ?? [],
    couple,
    gallery: gallery ?? [],
  };
}
