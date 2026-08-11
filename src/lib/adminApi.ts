import { NextRequest, NextResponse } from "next/server";

function getAuthToken(request: NextRequest): string | null {
  const headerToken = request.headers.get("x-admin-api-key")?.trim();
  if (headerToken) return headerToken;

  const authorization = request.headers.get("authorization")?.trim() ?? "";
  const bearerPrefix = "Bearer ";
  if (authorization.startsWith(bearerPrefix)) {
    return authorization.slice(bearerPrefix.length).trim() || null;
  }

  return null;
}

/**
 * Lightweight gate for admin-only API routes.
 */
export function requireAdminApiKey(request: NextRequest): NextResponse | null {
  const configuredKey = process.env.ADMIN_API_KEY?.trim();
  if (!configuredKey) {
    return NextResponse.json(
      { error: "Admin API is not configured" },
      { status: 500 }
    );
  }

  const provided = getAuthToken(request);
  if (!provided || provided !== configuredKey) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  return null;
}
