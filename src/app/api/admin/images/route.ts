import { NextRequest, NextResponse } from "next/server";
import { isWebsiteImageSlotKey, websiteImageSlotByKey } from "@/lib/imageSlots";
import { createServiceClient, requireAdmin } from "@/lib/supabase/server";
import { storagePublicUrl } from "@/lib/supabase/storage";

const IMAGE_BUCKET = "wedding-images";
const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
const acceptedTypes = new Map([
  ["image/jpeg", "jpg"],
  ["image/png", "png"],
  ["image/webp", "webp"],
]);

type WebsiteImageRow = {
  key: string;
  storage_path: string;
  storage_bucket: string;
  original_filename: string;
  updated_at: string;
};

function imageResponse(image: WebsiteImageRow) {
  return { ...image, url: storagePublicUrl(image.storage_bucket, image.storage_path) };
}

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

export async function GET() {
  if (!(await requireAdmin())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { data, error } = await createServiceClient()
    .from("website_images")
    .select("key, storage_path, storage_bucket, original_filename, updated_at")
    .returns<WebsiteImageRow[]>();
  if (error) {
    console.error("Failed to load website images", error);
    return NextResponse.json({ error: "Unable to load image settings." }, { status: 500 });
  }
  return NextResponse.json({ images: (data ?? []).map(imageResponse) });
}

export async function POST(request: NextRequest) {
  if (!(await requireAdmin())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const formData = await request.formData().catch(() => null);
  const key = String(formData?.get("key") ?? "");
  const file = formData?.get("image");
  if (!isWebsiteImageSlotKey(key)) return NextResponse.json({ error: "Unknown image slot." }, { status: 400 });
  if (!(file instanceof File)) return NextResponse.json({ error: "Choose an image before saving." }, { status: 400 });
  const extension = extensionFor(file);
  if (!extension || !acceptedTypes.has(file.type)) return NextResponse.json({ error: "Unsupported file. Choose a JPG, PNG, or WebP image." }, { status: 400 });
  if (file.size === 0 || file.size > MAX_IMAGE_BYTES) return NextResponse.json({ error: "Images must be between 1 byte and 10 MB." }, { status: 400 });
  if (!(await isValidImage(file))) return NextResponse.json({ error: "This file is not a valid image." }, { status: 400 });

  const supabase = createServiceClient();
  const { data: previous, error: previousError } = await supabase
    .from("website_images")
    .select("key, storage_path, storage_bucket, original_filename, updated_at")
    .eq("key", key)
    .maybeSingle<WebsiteImageRow>();
  if (previousError) return NextResponse.json({ error: "Unable to load the current image." }, { status: 500 });

  const path = `images/${key}/${crypto.randomUUID()}.${extension}`;
  const { error: uploadError } = await supabase.storage.from(IMAGE_BUCKET).upload(path, file, { contentType: file.type, cacheControl: "31536000", upsert: false });
  if (uploadError) {
    console.error("Failed to upload website image", uploadError);
    return NextResponse.json({ error: "Unable to upload the image." }, { status: 500 });
  }

  const { data: image, error: updateError } = await supabase
    .from("website_images")
    .upsert({ key, storage_path: path, storage_bucket: IMAGE_BUCKET, original_filename: file.name }, { onConflict: "key" })
    .select("key, storage_path, storage_bucket, original_filename, updated_at")
    .single<WebsiteImageRow>();
  if (updateError || !image) {
    console.error("Failed to activate website image", updateError);
    await supabase.storage.from(IMAGE_BUCKET).remove([path]);
    return NextResponse.json({ error: "Image uploaded, but could not be made active." }, { status: 500 });
  }

  if (previous?.storage_bucket === IMAGE_BUCKET) {
    const { error: removeError } = await supabase.storage.from(IMAGE_BUCKET).remove([previous.storage_path]);
    if (removeError) console.error("Failed to remove replaced website image", removeError);
  }
  return NextResponse.json({ image: imageResponse(image) });
}

export async function DELETE(request: NextRequest) {
  if (!(await requireAdmin())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const key = new URL(request.url).searchParams.get("key") ?? "";
  if (!isWebsiteImageSlotKey(key)) return NextResponse.json({ error: "Unknown image slot." }, { status: 400 });

  const supabase = createServiceClient();
  const { data: previous, error: loadError } = await supabase
    .from("website_images")
    .select("key, storage_path, storage_bucket, original_filename, updated_at")
    .eq("key", key)
    .maybeSingle<WebsiteImageRow>();
  if (loadError) return NextResponse.json({ error: "Unable to load the current image." }, { status: 500 });
  const { error: deleteError } = await supabase.from("website_images").delete().eq("key", key);
  if (deleteError) return NextResponse.json({ error: "Unable to reset this image." }, { status: 500 });
  if (previous?.storage_bucket === IMAGE_BUCKET) {
    const { error: removeError } = await supabase.storage.from(IMAGE_BUCKET).remove([previous.storage_path]);
    if (removeError) console.error("Failed to remove reset website image", removeError);
  }
  return NextResponse.json({ image: null, fallback: websiteImageSlotByKey[key].fallbackSrc });
}