/**
 * Storage URL helper — safe to import from both client and server components.
 * Only builds a public URL string from NEXT_PUBLIC_SUPABASE_URL; no secrets.
 */
export function storagePublicUrl(bucket: string, path: string) {
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  return `${base}/storage/v1/object/public/${bucket}/${path}`;
}
