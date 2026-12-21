import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import {
  buildGoogleAuthUrl,
  generatePkce,
  getAppBaseUrl,
  isGoogleOAuthConfigured,
  OAUTH_NEXT_COOKIE,
  OAUTH_STATE_COOKIE,
  OAUTH_TZ_COOKIE,
  OAUTH_VERIFIER_COOKIE,
} from "@/lib/auth/google";
import { shouldUseSecureCookie } from "@/lib/auth/session";
import { resolveTimezone } from "@/lib/dates";
import { safeRedirectPath } from "@/lib/urls";

export const runtime = "nodejs";

export async function GET(req: Request) {
  const baseUrl = getAppBaseUrl(req);
  if (!isGoogleOAuthConfigured()) {
    return NextResponse.redirect(
      new URL("/login?error=google_not_configured", baseUrl)
    );
  }

  const reqUrl = new URL(req.url);
  const nextPath = safeRedirectPath(reqUrl.searchParams.get("next"), "/today");
  const tz = resolveTimezone(reqUrl.searchParams.get("tz") ?? "UTC");
  const redirectUri = `${baseUrl}/api/auth/google/callback`;
  const { state, codeVerifier, codeChallenge } = generatePkce();
  const secure = await shouldUseSecureCookie(req);

  const cookieStore = await cookies();
  const cookieOpts = {
    httpOnly: true,
    sameSite: "lax" as const,
    path: "/",
    maxAge: 600,
    secure,
  };
  cookieStore.set(OAUTH_STATE_COOKIE, state, cookieOpts);
  cookieStore.set(OAUTH_VERIFIER_COOKIE, codeVerifier, cookieOpts);
  cookieStore.set(OAUTH_NEXT_COOKIE, nextPath, cookieOpts);
  cookieStore.set(OAUTH_TZ_COOKIE, tz, cookieOpts);

  const authUrl = buildGoogleAuthUrl({ redirectUri, state, codeChallenge });
  return NextResponse.redirect(authUrl);
}
