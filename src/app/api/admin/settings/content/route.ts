import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createServiceClient, requireAdmin } from "@/lib/supabase/server";
import { defaultWeddingContent, mergeWeddingContent, weddingContentSchema } from "@/lib/weddingContent";
import type { CoupleSettings, WeddingEvent } from "@/lib/types";

type DatabaseError = { message?: string; details?: string; hint?: string; code?: string } | null;

function databaseFailure(context: string, error: DatabaseError, fallback: string) {
  console.error(context, {
    message: error?.message,
    details: error?.details,
    hint: error?.hint,
    code: error?.code,
    error,
  });

  return NextResponse.json(
    {
      error: fallback,
      ...(process.env.NODE_ENV === "development" ? { databaseError: error } : {}),
    },
    { status: 500 },
  );
}

async function getSettings() {
  const supabase = createServiceClient();
  const { data: couple, error } = await supabase.from("couple_settings").select("*").limit(1).maybeSingle<CoupleSettings>();
  return { supabase, couple, error };
}

export async function GET() {
  if (!(await requireAdmin())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { supabase, couple, error } = await getSettings();
  if (error || !couple) return databaseFailure("Failed to load couple settings for wedding details:", error, "Unable to load wedding details.");
  const [{ data: row, error: contentError }, { data: events, error: eventsError }] = await Promise.all([
    supabase.from("wedding_content").select("content").eq("couple_settings_id", couple.id).maybeSingle<{ content: unknown }>(),
    supabase.from("wedding_events").select("*").order("starts_at").returns<WeddingEvent[]>(),
  ]);
  if (contentError) return databaseFailure("Failed to load wedding details:", contentError, "Unable to load wedding details.");
  if (eventsError) return databaseFailure("Failed to load wedding events:", eventsError, "Unable to load wedding events.");
  const defaults = defaultWeddingContent(couple);
  return NextResponse.json({ content: mergeWeddingContent(couple, row?.content), defaults, weddingDate: couple.wedding_date, events: events ?? [] });
}

const weddingEventSchema = z.object({
  id: z.string().uuid(),
  kind: z.enum(["ceremony", "reception"]),
  name: z.string().min(1).max(200),
  starts_at: z.string().min(1, "Choose a valid date and time."),
  venue_name: z.string().min(1, "Venue name is required.").max(200),
  address: z.string().min(1, "Address is required.").max(300),
  maps_url: z.string().min(1, "Google Maps URL is required.").max(500),
});

export async function PUT(request: NextRequest) {
  if (!(await requireAdmin())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = await request.json().catch(() => null) as { content?: unknown; weddingDate?: string; events?: unknown } | null;
  const parsed = weddingContentSchema.safeParse(body?.content);
  if (!parsed.success) return NextResponse.json({ error: "Wedding details are incomplete or invalid." }, { status: 400 });
  if (body?.weddingDate && Number.isNaN(Date.parse(body.weddingDate))) return NextResponse.json({ error: "Choose a valid wedding date." }, { status: 400 });
  const parsedEvents = z.array(weddingEventSchema).max(10).safeParse(body?.events ?? []);
  if (!parsedEvents.success) return NextResponse.json({ error: "Wedding events are incomplete or invalid." }, { status: 400 });
  const { supabase, couple, error } = await getSettings();
  if (error || !couple) return databaseFailure("Failed to load couple settings before saving wedding details:", error, "Unable to load wedding details.");
  const content = parsed.data;
  const { data: previousRow, error: previousContentError } = await supabase.from("wedding_content").select("content").eq("couple_settings_id", couple.id).maybeSingle<{ content: unknown }>();
  if (previousContentError) return databaseFailure("Failed to load current wedding details before saving:", previousContentError, "Unable to save wedding details.");
  const previousContent = mergeWeddingContent(couple, previousRow?.content);
  const previousStoryPaths = new Set(previousContent.story.items.map((item) => item.imagePath).filter((path): path is string => Boolean(path?.startsWith("story/"))));
  const nextStoryPaths = new Set(content.story.items.map((item) => item.imagePath).filter((path): path is string => Boolean(path?.startsWith("story/"))));
  const { data: savedContent, error: contentError } = await supabase
    .from("wedding_content")
    .upsert({ couple_settings_id: couple.id, content, updated_at: new Date().toISOString() }, { onConflict: "couple_settings_id" })
    .select("content")
    .single<{ content: unknown }>();
  if (contentError || !savedContent) return databaseFailure("Failed to save wedding details:", contentError, "Unable to save wedding details.");
  const removedStoryPaths = [...previousStoryPaths].filter((path) => !nextStoryPaths.has(path));
  if (removedStoryPaths.length) {
    const { error: removeError } = await supabase.storage.from("wedding-images").remove(removedStoryPaths);
    if (removeError) console.error("Failed to clean up deleted story images", removeError);
  }

  // Persist ceremony/reception edits into wedding_events. Existing rows keep
  // their id/name; the couple-provided label text (location.ceremonyLabel /
  // location.receptionLabel) remains the display label in the public UI.
  for (const event of parsedEvents.data) {
    const { id, ...updates } = event;
    const { error: eventError } = await supabase
      .from("wedding_events")
      .update(updates)
      .eq("id", id);
    if (eventError) {
      console.error("Failed to save wedding event", eventError);
      return databaseFailure("Failed to save wedding event:", eventError, "Wedding details saved, but the ceremony/reception details could not be updated.");
    }
  }

  const { error: coupleError } = await supabase.from("couple_settings").update({ wedding_date: body?.weddingDate ?? couple.wedding_date, bride_whish_phone: content.gifts.brideNumber || null, groom_whish_phone: content.gifts.groomNumber || null, closing_message: content.footer.message || null }).eq("id", couple.id);
  if (coupleError) return databaseFailure("Failed to synchronize shared wedding settings:", coupleError, "Wedding details saved, but shared settings could not be updated.");
  return NextResponse.json({ content: savedContent.content, weddingDate: body?.weddingDate ?? couple.wedding_date, events: parsedEvents.data });
}

export async function DELETE() {
  if (!(await requireAdmin())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { supabase, couple, error } = await getSettings();
  if (error || !couple) return databaseFailure("Failed to load couple settings before resetting wedding details:", error, "Unable to load wedding details.");
  const { error: deleteError } = await supabase.from("wedding_content").delete().eq("couple_settings_id", couple.id);
  if (deleteError) return databaseFailure("Failed to reset wedding details:", deleteError, "Unable to reset wedding details.");
  return NextResponse.json({ content: defaultWeddingContent(couple), weddingDate: couple.wedding_date });
}