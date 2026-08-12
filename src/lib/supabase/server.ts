import "server-only";
import { createServerClient } from "@supabase/ssr";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";

type SupabaseCookieValue = {
  name: string;
  value: string;
  options?: {
    domain?: string;
    expires?: Date;
    httpOnly?: boolean;
    maxAge?: number;
    path?: string;
    sameSite?: "lax" | "strict" | "none";
    secure?: boolean;
  };
};

function parseAdminEmails(): Set<string> {
  const raw = process.env.ADMIN_EMAILS ?? process.env.ADMIN_EMAIL ?? "";
  return new Set(
    raw
      .split(",")
      .map((email) => email.trim().toLowerCase())
      .filter(Boolean)
  );
}

/**
 * Server-only Supabase client using the SERVICE ROLE key. Bypasses RLS.
 * Never import this from a "use client" component. It is the only place
 * allowed to read/write `guests` and `rsvps` directly, because it's the
 * only place that can safely validate a guest slug before returning data.
 */
export function createServiceClient() {
  return createSupabaseClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { persistSession: false } }
  );
}

export async function createServerSupabaseClient() {
  const cookieStore = await cookies();

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet: SupabaseCookieValue[]) {
          try {
            cookiesToSet.forEach(({ name, value, options }: SupabaseCookieValue) => {
              cookieStore.set(name, value, {
                ...options,
                path: options?.path ?? "/",
                sameSite: options?.sameSite ?? "lax",
                secure: options?.secure ?? process.env.NODE_ENV !== "development",
                httpOnly: options?.httpOnly ?? true,
              });
            });
          } catch {
            // Ignore cookie write failures in server components during renders.
          }
        },
      },
    }
  );
}

export async function requireAdmin() {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    return null;
  }

  const email = user.email?.trim().toLowerCase();
  const allowedAdmins = parseAdminEmails();

  if (!email || !allowedAdmins.has(email)) {
    return null;
  }

  return user;
}

export async function getAdminSession() {
  const adminUser = await requireAdmin();
  if (!adminUser) {
    return null;
  }

  const supabase = await createServerSupabaseClient();
  const {
    data: { session },
    error,
  } = await supabase.auth.getSession();

  if (error || !session) {
    return null;
  }

  const email = session.user.email?.trim().toLowerCase();
  if (!email || email !== adminUser.email?.trim().toLowerCase()) {
    return null;
  }

  return session;
}

export async function requireAdminSession() {
  return (await getAdminSession()) ?? null;
}
