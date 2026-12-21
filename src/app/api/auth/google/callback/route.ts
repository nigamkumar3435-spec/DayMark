import crypto from "node:crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import {
  exchangeGoogleCode,
  getAppBaseUrl,
  isGoogleOAuthConfigured,
  OAUTH_NEXT_COOKIE,
  OAUTH_STATE_COOKIE,
  OAUTH_TZ_COOKIE,
  OAUTH_VERIFIER_COOKIE,
} from "@/lib/auth/google";
import { createSession, setSessionCookie } from "@/lib/auth/session";
import { resolveTimezone } from "@/lib/dates";
import { getDb, newId } from "@/lib/db";
import { safeRedirectPath } from "@/lib/urls";

export const runtime = "nodejs";

function timingSafeEqualStr(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export async function GET(req: Request) {
  const baseUrl = getAppBaseUrl(req);
  const cookieStore = await cookies();

  const clearOAuthCookies = () => {
    cookieStore.delete(OAUTH_STATE_COOKIE);
    cookieStore.delete(OAUTH_VERIFIER_COOKIE);
    cookieStore.delete(OAUTH_NEXT_COOKIE);
    cookieStore.delete(OAUTH_TZ_COOKIE);
  };

  if (!isGoogleOAuthConfigured()) {
    clearOAuthCookies();
    return NextResponse.redirect(
      new URL("/login?error=google_not_configured", baseUrl)
    );
  }

  const reqUrl = new URL(req.url);
  const code = reqUrl.searchParams.get("code");
  const state = reqUrl.searchParams.get("state");
  const error = reqUrl.searchParams.get("error");

  const storedState = cookieStore.get(OAUTH_STATE_COOKIE)?.value;
  const codeVerifier = cookieStore.get(OAUTH_VERIFIER_COOKIE)?.value;
  const nextPath = safeRedirectPath(
    cookieStore.get(OAUTH_NEXT_COOKIE)?.value,
    "/today"
  );
  const tz = resolveTimezone(cookieStore.get(OAUTH_TZ_COOKIE)?.value);

  clearOAuthCookies();

  if (error || !code || !state || !storedState || !codeVerifier) {
    return NextResponse.redirect(new URL("/login?error=google_cancelled", baseUrl));
  }

  if (!timingSafeEqualStr(state, storedState)) {
    return NextResponse.redirect(new URL("/login?error=google_state", baseUrl));
  }

  try {
    const redirectUri = `${baseUrl}/api/auth/google/callback`;
    const profile = await exchangeGoogleCode({
      code,
      codeVerifier,
      redirectUri,
    });

    const db = getDb();
    const email = profile.email.toLowerCase();

    let userRow = db
      .prepare("SELECT id FROM users WHERE googleId = ? LIMIT 1")
      .get(profile.sub) as { id: string } | undefined;

    if (!userRow) {
      const byEmail = db
        .prepare("SELECT id FROM users WHERE email = ? LIMIT 1")
        .get(email) as { id: string } | undefined;

      if (byEmail) {
        db.prepare(
          "UPDATE users SET googleId = ?, avatarUrl = COALESCE(avatarUrl, ?) WHERE id = ?"
        ).run(profile.sub, profile.picture ?? null, byEmail.id);
        userRow = byEmail;
      } else {
        const userId = newId();
        const displayName =
          profile.name?.trim() || email.split("@")[0] || "Daymark User";
        db.prepare(`
          INSERT INTO users (
            id, name, email, passwordHash, googleId, avatarUrl,
            dailyTaskLimit, timezone, isDemo, createdAt
          ) VALUES (?, ?, ?, NULL, ?, ?, 3, ?, 0, ?)
        `).run(
          userId,
          displayName,
          email,
          profile.sub,
          profile.picture ?? null,
          tz,
          new Date().toISOString()
        );
        userRow = { id: userId };
      }
    }

    const session = createSession(userRow.id);
    await setSessionCookie(session.rawToken, session.expiresAt, req);

    return NextResponse.redirect(new URL(nextPath, baseUrl));
  } catch {
    return NextResponse.redirect(new URL("/login?error=google_failed", baseUrl));
  }
}
