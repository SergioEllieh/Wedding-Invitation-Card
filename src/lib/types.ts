/**
 * Shared domain types. Mirrors the Supabase schema in /supabase/schema.sql.
 */

export type InvitedBy = "bride" | "groom";
export type RsvpStatus = "pending" | "yes" | "no";

export interface Guest {
  id: string;
  invite_slug: string; // URL-friendly, name-based slug, e.g. /invite/nemer-ellieh
  guest_name: string | null;
  family_name: string | null;
  display_name: string; // "The Haddad Family", "Nour & Karim", etc. — what the UI renders.
  invitation_message: string | null;
  max_guests: number;
  invited_by: InvitedBy;
  created_at: string;
}

export interface Rsvp {
  id: string;
  guest_id: string;
  status: RsvpStatus;
  attending_count: number;
  guest_names: string[] | null;
  invited_guest_ids: string[];
  message: string | null;
  responded_at: string | null;
  updated_at: string;
}

export interface InvitedGuest {
  id: string;
  full_name: string;
}

export interface WeddingEvent {
  id: string;
  kind: "ceremony" | "reception";
  name: string;
  starts_at: string; // ISO timestamp
  venue_name: string;
  address: string;
  maps_url: string;
}

export interface GalleryImage {
  id: string;
  storage_path: string; // path within the Supabase Storage bucket
  alt_text: string | null;
  sort_order: number;
}

export interface WebsiteImage {
  key: string;
  storage_path: string;
  storage_bucket: string;
  original_filename: string;
  updated_at: string;
}

export interface WeddingContentRow {
  couple_settings_id: string;
  content: unknown;
}

export interface CoupleSettings {
  id: string;
  bride_name: string;
  groom_name: string;
  wedding_date: string; // ISO timestamp, used for the countdown
  music_path: string | null;
  music_filename: string | null;
  couple_photo_path: string | null;
  bride_whish_phone: string | null;
  groom_whish_phone: string | null;
  closing_message: string | null;
}

/** Shape returned by GET /api/rsvp/[slug] — everything a page needs to render for one guest. */
export interface InvitationPayload {
  guest: Guest;
  invitedGuests: InvitedGuest[];
  rsvp: Rsvp | null;
  events: WeddingEvent[];
  couple: CoupleSettings;
  gallery: GalleryImage[];
  images: WebsiteImage[];
}
