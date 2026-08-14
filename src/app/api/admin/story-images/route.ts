import { NextRequest, NextResponse } from "next/server";
import { createServiceClient, requireAdmin } from "@/lib/supabase/server";
import { storagePublicUrl } from "@/lib/supabase/storage";
import { mergeWeddingContent } from "@/lib/weddingContent";
import type { CoupleSettings } from "@/lib/types";

const IMAGE_BUCKET = "wedding-images";
const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
const acceptedTypes = new Map([
  ["image/jpeg", "jpg"],
  ["image/png", "png"],
  ["image/webp", "webp"],
]);

function extensionFor(file: File) {
  const byType = acceptedTypes.get(file.type);
  if (byType) return byType;
  const extension = file.name.toLowerCase().split(".").pop();
  return extension === "jpg" || extension === "jpeg" || extension === "png" || extension === "webp" ? extension : null;
}

async function isValidImage(file: File) {
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (bytes.length < 12) return false;
  const isJpeg = bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  const isPng = bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47;
  const isWebp = String.fromCharCode(...bytes.slice(0, 4)) === "RIFF" && String.fromCharCode(...bytes.slice(8, 12)) === "WEBP";
  return isJpeg || isPng || isWebp;
}

export async function POST(request: NextRequest) {
  if (!(await requireAdmin())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const formData = await request.formData().catch(() => null);
  const file = formData?.get("image");
  const storyId = String(formData?.get("storyId") ?? "");
  if (!(file instanceof File)) return NextResponse.json({ error: "Choose an image before adding the story." }, { status: 400 });
  const extension = extensionFor(file);
  if (!extension || !acceptedTypes.has(file.type)) return NextResponse.json({ error: "Unsupported file. Choose a JPG, PNG, or WebP image." }, { status: 400 });
  if (file.size === 0 || file.size > MAX_IMAGE_BYTES) return NextResponse.json({ error: "Images must be between 1 byte and 10 MB." }, { status: 400 });
  if (!(await isValidImage(file))) return NextResponse.json({ error: "This file is not a valid image." }, { status: 400 });

  const supabase = createServiceClient();
  const storagePath = `story/${crypto.randomUUID()}.${extension}`;
  const { error } = await supabase.storage.from(IMAGE_BUCKET).upload(storagePath, file, { contentType: file.type, cacheControl: "31536000", upsert: false });
  if (error) {
    console.error("Failed to upload story image", error);
    return NextResponse.json({ error: "Unable to upload the story image." }, { status: 500 });
  }

  if (!storyId) return NextResponse.json({ storagePath, storageBucket: IMAGE_BUCKET, url: storagePublicUrl(IMAGE_BUCKET, storagePath) });

  const { data: couple, error: coupleError } = await supabase.from("couple_settings").select("*").limit(1).maybeSingle<CoupleSettings>();
  if (coupleError || !couple) {
    await supabase.storage.from(IMAGE_BUCKET).remove([storagePath]);
    return NextResponse.json({ error: "Unable to load wedding details." }, { status: 500 });
  }
  const { data: row, error: contentError } = await supabase.from("wedding_content").select("content").eq("couple_settings_id", couple.id).maybeSingle<{ content: unknown }>();
  if (contentError) {
    await supabase.storage.from(IMAGE_BUCKET).remove([storagePath]);
    return NextResponse.json({ error: "Unable to load story details." }, { status: 500 });
  }
  const content = mergeWeddingContent(couple, row?.content);
  const itemIndex = content.story.items.findIndex((item) => item.id === storyId);
  if (itemIndex === -1) {
    await supabase.storage.from(IMAGE_BUCKET).remove([storagePath]);
    return NextResponse.json({ error: "This story no longer exists." }, { status: 404 });
  }
  const previousPath = content.story.items[itemIndex]!.imagePath;
  content.story.items[itemIndex] = { ...content.story.items[itemIndex]!, imagePath: storagePath, imageBucket: IMAGE_BUCKET };
  const { error: updateError } = await supabase.from("wedding_content").upsert({ couple_settings_id: couple.id, content, updated_at: new Date().toISOString() }, { onConflict: "couple_settings_id" });
  if (updateError) {
    await supabase.storage.from(IMAGE_BUCKET).remove([storagePath]);
    return NextResponse.json({ error: "Unable to update the story image." }, { status: 500 });
  }
  if (previousPath?.startsWith("story/")) await supabase.storage.from(IMAGE_BUCKET).remove([previousPath]);
  return NextResponse.json({ storagePath, storageBucket: IMAGE_BUCKET, url: storagePublicUrl(IMAGE_BUCKET, storagePath) });
}

export async function DELETE(request: NextRequest) {
  if (!(await requireAdmin())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const storagePath = new URL(request.url).searchParams.get("path") ?? "";
  if (!storagePath.startsWith("story/")) return NextResponse.json({ error: "Invalid story image path." }, { status: 400 });
  const { error } = await createServiceClient().storage.from(IMAGE_BUCKET).remove([storagePath]);
  if (error) {
    console.error("Failed to delete story image", error);
    return NextResponse.json({ error: "Unable to delete the story image." }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}