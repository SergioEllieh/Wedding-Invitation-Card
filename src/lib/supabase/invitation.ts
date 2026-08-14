import "server-only";
import { createServiceClient } from "@/lib/supabase/server";
import type {
  CoupleSettings,
  GalleryImage,
  Guest,
  InvitedGuest,
  Rsvp,
  WeddingEvent,
  WebsiteImage,
  WeddingContentRow,
} from "@/lib/types";
import { mergeWeddingContent, type WeddingContent } from "@/lib/weddingContent";

const PUBLIC_GUEST_COLUMNS =
  "id, invite_slug, guest_name, family_name, display_name, invitation_message, max_guests, invited_by, created_at";

export interface InvitationData {
  guest: Guest;
  invitedGuests: InvitedGuest[];
  rsvp: Rsvp | null;
  events: WeddingEvent[];
  couple: CoupleSettings;
  gallery: GalleryImage[];
  images: WebsiteImage[];
  content: WeddingContent;
}

export async function getInvitedGuests(guest: Guest): Promise<InvitedGuest[]> {
  const supabase = createServiceClient();
  const { data: group } = await supabase
    .from("invitation_groups")
    .select("id")
    .eq("guest_id", guest.id)
    .maybeSingle<{ id: string }>();

  if (group) {
    const { data: members } = await supabase
      .from("invitation_group_members")
      .select("id, full_name")
      .eq("group_id", group.id)
      .order("created_at")
      .returns<InvitedGuest[]>();

    if (members?.length) return members;
  }

  const fullName = [guest.guest_name, guest.family_name].filter(Boolean).join(" ") || guest.display_name;
  return [{ id: guest.id, full_name: fullName }];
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

  const [{ data: rsvp }, { data: events }, { data: couple }, { data: gallery }, { data: images }, invitedGuests] =
    await Promise.all([
      supabase.from("rsvps").select("*").eq("guest_id", guest.id).maybeSingle<Rsvp>(),
      supabase.from("wedding_events").select("*").order("starts_at").returns<WeddingEvent[]>(),
      supabase.from("couple_settings").select("*").limit(1).maybeSingle<CoupleSettings>(),
      supabase
        .from("gallery_images")
        .select("*")
        .order("sort_order")
        .returns<GalleryImage[]>(),
      supabase.from("website_images").select("key, storage_path, storage_bucket, original_filename, updated_at").returns<WebsiteImage[]>(),
      getInvitedGuests(guest),
    ]);

  if (!couple) return null;

  const { data: contentRow } = await supabase
    .from("wedding_content")
    .select("couple_settings_id, content")
    .eq("couple_settings_id", couple.id)
    .maybeSingle<WeddingContentRow>();

  return {
    guest,
    invitedGuests,
    rsvp: rsvp ?? null,
    events: events ?? [],
    couple,
    gallery: gallery ?? [],
    images: images ?? [],
    content: mergeWeddingContent(couple, contentRow?.content),
  };
}
