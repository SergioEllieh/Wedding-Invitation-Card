import { NextRequest, NextResponse } from "next/server";
import { createServiceClient, requireAdmin } from "@/lib/supabase/server";

const MUSIC_BUCKET = "wedding-assets";
const LEGACY_MUSIC_PATH = "legacy-static";
const MAX_MUSIC_BYTES = 25 * 1024 * 1024;

type MusicSettings = {
  id: string;
  music_path: string | null;
  music_filename: string | null;
};

function musicResponse(settings: MusicSettings) {
  return {
    music: settings.music_path
      ? {
          path: settings.music_path,
          filename: settings.music_filename ?? "Wedding Music.mp3",
          isLegacy: settings.music_path === LEGACY_MUSIC_PATH,
        }
      : null,
  };
}

async function getMusicSettings() {
  const supabase = createServiceClient();
  const { data, error } = await supabase
    .from("couple_settings")
    .select("id, music_path, music_filename")
    .limit(1)
    .maybeSingle<MusicSettings>();

  return { supabase, data, error };
}

export async function GET() {
  if (!(await requireAdmin())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { data, error } = await getMusicSettings();
  if (error || !data) {
    console.error("Failed to load music settings", error);
    return NextResponse.json({ error: "Unable to load music settings." }, { status: 500 });
  }

  return NextResponse.json(musicResponse(data));
}

export async function POST(request: NextRequest) {
  if (!(await requireAdmin())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const formData = await request.formData().catch(() => null);
  const file = formData?.get("music");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "Choose an MP3 file before saving." }, { status: 400 });
  }

  const isMp3 = file.type === "audio/mpeg" || file.name.toLowerCase().endsWith(".mp3");
  if (!isMp3) {
    return NextResponse.json({ error: "Unsupported file. Please choose an MP3 audio file." }, { status: 400 });
  }
  if (file.size === 0 || file.size > MAX_MUSIC_BYTES) {
    return NextResponse.json({ error: "Music files must be between 1 byte and 25 MB." }, { status: 400 });
  }

  const { supabase, data: settings, error: settingsError } = await getMusicSettings();
  if (settingsError || !settings) {
    console.error("Failed to load music settings", settingsError);
    return NextResponse.json({ error: "Unable to load music settings." }, { status: 500 });
  }

  const path = `music/${crypto.randomUUID()}.mp3`;
  const { error: uploadError } = await supabase.storage.from(MUSIC_BUCKET).upload(path, file, {
    contentType: "audio/mpeg",
    cacheControl: "3600",
    upsert: false,
  });
  if (uploadError) {
    console.error("Failed to upload music", uploadError);
    return NextResponse.json({ error: "Unable to upload music." }, { status: 500 });
  }

  const { data: updated, error: updateError } = await supabase
    .from("couple_settings")
    .update({ music_path: path, music_filename: file.name })
    .eq("id", settings.id)
    .select("id, music_path, music_filename")
    .single<MusicSettings>();

  if (updateError || !updated) {
    console.error("Failed to save active music", updateError);
    await supabase.storage.from(MUSIC_BUCKET).remove([path]);
    return NextResponse.json({ error: "Music uploaded, but it could not be saved as active." }, { status: 500 });
  }

  if (settings.music_path?.startsWith("music/")) {
    const { error: removeError } = await supabase.storage.from(MUSIC_BUCKET).remove([settings.music_path]);
    if (removeError) console.error("Failed to remove replaced music", removeError);
  }

  return NextResponse.json(musicResponse(updated));
}

export async function DELETE() {
  if (!(await requireAdmin())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { supabase, data: settings, error: settingsError } = await getMusicSettings();
  if (settingsError || !settings) {
    console.error("Failed to load music settings", settingsError);
    return NextResponse.json({ error: "Unable to load music settings." }, { status: 500 });
  }

  const { error: updateError } = await supabase
    .from("couple_settings")
    .update({ music_path: null, music_filename: null })
    .eq("id", settings.id);
  if (updateError) {
    console.error("Failed to remove active music", updateError);
    return NextResponse.json({ error: "Unable to remove music." }, { status: 500 });
  }

  if (settings.music_path?.startsWith("music/")) {
    const { error: removeError } = await supabase.storage.from(MUSIC_BUCKET).remove([settings.music_path]);
    if (removeError) console.error("Failed to delete removed music", removeError);
  }

  return NextResponse.json({ music: null });
}