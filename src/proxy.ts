import { createServerClient } from "@supabase/ssr";
import { NextRequest, NextResponse } from "next/server";
import { locales, defaultLocale } from "@/lib/i18n/config";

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

async function isAuthenticatedAdmin(request: NextRequest): Promise<boolean> {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const allowedAdmins = parseAdminEmails();

  if (!supabaseUrl || !supabaseAnonKey || allowedAdmins.size === 0) {
    return false;
  }

  const response = NextResponse.next();
  const supabase = createServerClient(supabaseUrl, supabaseAnonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet: SupabaseCookieValue[]) {
        cookiesToSet.forEach(({ name, value, options }: SupabaseCookieValue) => {
          response.cookies.set(name, value, options);
        });
      },
    },
  });

  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user?.email) {
    return false;
  }

  return allowedAdmins.has(user.email.trim().toLowerCase());
}

/**
 * Locale routing proxy (formerly "middleware", renamed in Next.js 16).
 * - Leaves already-prefixed URLs (/en/..., /ar/...) untouched unless they are
 *   within the admin section, which is checked server-side.
 * - Leaves /invite/<slug> untouched — that's the canonical, permanent,
 *   locale-less personalized invitation URL; app/invite/[slug]/page.tsx
 *   derives the locale itself from the guest's preferred_locale.
 * - Redirects any other bare path (e.g. "/", or a legacy "/<slug>" link)
 *   to a locale-prefixed URL, preferring the browser's Accept-Language
 *   header, falling back to `en`.
 */
export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Skip Next internals, static assets, and the canonical /invite/<slug> route.
  if (
    pathname.startsWith("/_next") ||
    pathname.startsWith("/api") ||
    pathname.startsWith("/invite") ||
    pathname.includes(".")
  ) {
    return NextResponse.next();
  }

  const isAdminLoginPath =
    pathname === "/admin/login" ||
    pathname === "/admin/login/" ||
    pathname.startsWith("/admin/login/") ||
    pathname === "/en/admin/login" ||
    pathname === "/ar/admin/login" ||
    pathname.startsWith("/en/admin/login/") ||
    pathname.startsWith("/ar/admin/login/");

  const isAdminPath =
    pathname === "/admin" ||
    pathname.startsWith("/admin/") ||
    pathname === "/en/admin" ||
    pathname.startsWith("/en/admin/") ||
    pathname === "/ar/admin" ||
    pathname.startsWith("/ar/admin/");

  if (isAdminPath && !isAdminLoginPath) {
    const isAdminAuthenticated = await isAuthenticatedAdmin(request);

    if (!isAdminAuthenticated) {
      const loginUrl = request.nextUrl.clone();
      loginUrl.pathname = "/admin/login";
      loginUrl.search = "";
      return NextResponse.redirect(loginUrl);
    }
  }

  const pathnameHasLocale = locales.some(
    (locale) => pathname === `/${locale}` || pathname.startsWith(`/${locale}/`)
  );
  if (pathnameHasLocale) return NextResponse.next();

  const acceptLanguage = request.headers.get("accept-language") ?? "";
  const preferred = acceptLanguage.toLowerCase().includes("ar")
    ? "ar"
    : defaultLocale;

  const url = request.nextUrl.clone();
  url.pathname = `/${preferred}${pathname}`;
  return NextResponse.redirect(url);
}

export const config = {
  matcher: ["/((?!_next|api|.*\\..*).*)"],
};
