import { notFound } from "next/navigation";
import { createServiceClient } from "@/lib/supabase/server";
import type { CoupleSettings, GalleryImage, Guest, Rsvp, WeddingEvent } from "@/lib/types";
import InvitationClient from "./InvitationClient";

export const revalidate = 0; // always fresh — RSVP state must never be stale

async function getInvitationData(slug: string) {
  const supabase = createServiceClient();

  const { data: guest } = await supabase
    .from("guests")
    .select("*")
    .eq("slug", slug)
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

export default async function InvitationPage({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { slug } = await params;
  const data = await getInvitationData(slug);
  if (!data) notFound();

  return <InvitationClient {...data} />;
}
