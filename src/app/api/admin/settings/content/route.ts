import { NextRequest, NextResponse } from "next/server";
import { createServiceClient, requireAdmin } from "@/lib/supabase/server";
import { defaultWeddingContent, weddingContentSchema } from "@/lib/weddingContent";
import type { CoupleSettings } from "@/lib/types";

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
  const { data: row, error: contentError } = await supabase.from("wedding_content").select("content").eq("couple_settings_id", couple.id).maybeSingle<{ content: unknown }>();
  if (contentError) return databaseFailure("Failed to load wedding details:", contentError, "Unable to load wedding details.");
  const defaults = defaultWeddingContent(couple);
  return NextResponse.json({ content: row?.content ?? defaults, defaults, weddingDate: couple.wedding_date });
}

export async function PUT(request: NextRequest) {
  if (!(await requireAdmin())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = await request.json().catch(() => null) as { content?: unknown; weddingDate?: string } | null;
  const parsed = weddingContentSchema.safeParse(body?.content);
  if (!parsed.success) return NextResponse.json({ error: "Wedding details are incomplete or invalid." }, { status: 400 });
  if (body?.weddingDate && Number.isNaN(Date.parse(body.weddingDate))) return NextResponse.json({ error: "Choose a valid wedding date." }, { status: 400 });
  const { supabase, couple, error } = await getSettings();
  if (error || !couple) return databaseFailure("Failed to load couple settings before saving wedding details:", error, "Unable to load wedding details.");
  const content = parsed.data;
  const { data: savedContent, error: contentError } = await supabase
    .from("wedding_content")
    .upsert({ couple_settings_id: couple.id, content, updated_at: new Date().toISOString() }, { onConflict: "couple_settings_id" })
    .select("content")
    .single<{ content: unknown }>();
  if (contentError || !savedContent) return databaseFailure("Failed to save wedding details:", contentError, "Unable to save wedding details.");
  const { error: coupleError } = await supabase.from("couple_settings").update({ wedding_date: body?.weddingDate ?? couple.wedding_date, bride_whish_phone: content.gifts.brideNumber || null, groom_whish_phone: content.gifts.groomNumber || null, closing_message: content.footer.message || null }).eq("id", couple.id);
  if (coupleError) return databaseFailure("Failed to synchronize shared wedding settings:", coupleError, "Wedding details saved, but shared settings could not be updated.");
  return NextResponse.json({ content: savedContent.content, weddingDate: body?.weddingDate ?? couple.wedding_date });
}

export async function DELETE() {
  if (!(await requireAdmin())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { supabase, couple, error } = await getSettings();
  if (error || !couple) return databaseFailure("Failed to load couple settings before resetting wedding details:", error, "Unable to load wedding details.");
  const { error: deleteError } = await supabase.from("wedding_content").delete().eq("couple_settings_id", couple.id);
  if (deleteError) return databaseFailure("Failed to reset wedding details:", deleteError, "Unable to reset wedding details.");
  return NextResponse.json({ content: defaultWeddingContent(couple), weddingDate: couple.wedding_date });
}