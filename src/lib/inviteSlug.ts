import type { SupabaseClient } from "@supabase/supabase-js";

const FALLBACK_SLUG = "invite";
const MAX_COLLISION_ATTEMPTS = 5000;

/**
 * Converts a guest-facing name into a URL-safe slug.
 * Example: "Joseph & Maria Khoury" -> "joseph-and-maria-khoury"
 */
export function normalizeInviteSlug(value: string): string {
  const normalized = normalizeSlugValue(value);

  return normalized || FALLBACK_SLUG;
}

/**
 * Normalizes an explicitly supplied slug without manufacturing a fallback.
 * Use this for flows where the admin must provide a meaningful URL segment.
 */
export function normalizeRequiredInviteSlug(value: string): string | null {
  return normalizeSlugValue(value) || null;
}

function normalizeSlugValue(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function buildCollisionCandidate(baseSlug: string, attempt: number): string {
  if (attempt <= 0) return baseSlug;
  return `${baseSlug}-${attempt + 1}`;
}

export interface UniqueSlugOptions {
  supabase: SupabaseClient;
  weddingId: string;
  source: string;
  excludeGuestId?: string;
}

/**
 * Finds a wedding-scoped unique invite slug by appending numeric suffixes.
 * Example collisions: george-haddad -> george-haddad-2 -> george-haddad-3
 */
export async function generateUniqueInviteSlug({
  supabase,
  weddingId,
  source,
  excludeGuestId,
}: UniqueSlugOptions): Promise<string> {
  const baseSlug = normalizeInviteSlug(source);

  for (let attempt = 0; attempt < MAX_COLLISION_ATTEMPTS; attempt += 1) {
    const candidate = buildCollisionCandidate(baseSlug, attempt);

    const { data, error } = await supabase
      .from("guests")
      .select("id")
      .eq("wedding_id", weddingId)
      .eq("invite_slug", candidate)
      .maybeSingle<{ id: string }>();

    if (error) {
      throw error;
    }

    if (!data || data.id === excludeGuestId) {
      return candidate;
    }
  }

  throw new Error("Unable to generate a unique invite_slug");
}
