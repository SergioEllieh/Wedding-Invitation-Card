"use client";

import { createBrowserClient } from "@supabase/ssr";

/**
 * Browser-side Supabase client. Uses the anon key only — safe to ship to
 * the client. Only touches tables that have public-read RLS policies
 * (couple_settings, wedding_events, gallery_images). Guest/RSVP data is
 * always fetched/written through the /api/rsvp routes instead.
 */
export function createClient() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      auth: {
        persistSession: true,
        detectSessionInUrl: false,
        flowType: "pkce",
      },
    }
  );
}
