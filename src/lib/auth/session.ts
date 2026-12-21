import crypto from "node:crypto";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { getDb, newId } from "../db";
import type { SafeUser } from "../types";

export const SESSION_COOKIE_NAME = "daymark_session";
const SESSION_TTL_DAYS = 30;

interface UserRow {
  id: string;
  name: string;
  email: string;
  passwordHash: string | null;
  googleId: string | null;
  avatarUrl: string | null;
  dailyTaskLimit: number;
  timezone: string;
  isDemo: number;
  createdAt: string;
}

export function hashSessionToken(rawToken: string): string {
  return crypto.createHash("sha256").update(rawToken).digest("hex");
}

export function toSafeUser(row: UserRow): SafeUser {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    avatarUrl: row.avatarUrl,
    hasPassword: Boolean(row.passwordHash),
    hasGoogle: Boolean(row.googleId),
    dailyTaskLimit: row.dailyTaskLimit,
    timezone: row.timezone,
    isDemo: row.isDemo === 1,
    createdAt: row.createdAt,
  };
}

export async function shouldUseSecureCookie(req?: Request): Promise<boolean> {
  if (process.env.FORCE_SECURE_COOKIE === "true") return true;
  if (req) {
    const forwarded = req.headers.get("x-forwarded-proto");
    if (forwarded) {
      return forwarded.split(",")[0]?.trim() === "https";
    }
    return req.url.startsWith("https://");
  }
  const h = await headers();
  const forwarded = h.get("x-forwarded-proto");
  if (forwarded) {
    return forwarded.split(",")[0]?.trim() === "https";
  }
  const appUrl = process.env.APP_URL ?? "";
  return appUrl.startsWith("https://");
}

export function createSession(userId: string): {
  rawToken: string;
  expiresAt: Date;
} {
  const db = getDb();
  const rawToken = crypto.randomBytes(32).toString("base64url");
  const tokenHash = hashSessionToken(rawToken);
  const now = new Date();
  const expiresAt = new Date(now.getTime() + SESSION_TTL_DAYS * 86_400_000);

  db.prepare(
    "DELETE FROM sessions WHERE expiresAt <= ?"
  ).run(now.toISOString());

  db.prepare(`
    INSERT INTO sessions (id, userId, tokenHash, expiresAt, createdAt)
    VALUES (?, ?, ?, ?, ?)
  `).run(newId(), userId, tokenHash, expiresAt.toISOString(), now.toISOString());

  return { rawToken, expiresAt };
}

export function deleteSessionByToken(rawToken: string): void {
  const db = getDb();
  const tokenHash = hashSessionToken(rawToken);
  db.prepare("DELETE FROM sessions WHERE tokenHash = ?").run(tokenHash);
}

export function getUserBySessionToken(rawToken: string): SafeUser | null {
  if (!rawToken || typeof rawToken !== "string") return null;
  const db = getDb();
  const tokenHash = hashSessionToken(rawToken);
  const nowIso = new Date().toISOString();

  const row = db
    .prepare(`
      SELECT
        u.id, u.name, u.email, u.passwordHash, u.googleId, u.avatarUrl,
        u.dailyTaskLimit, u.timezone, u.isDemo, u.createdAt
      FROM sessions s
      INNER JOIN users u ON u.id = s.userId
      WHERE s.tokenHash = ? AND s.expiresAt > ?
      LIMIT 1
    `)
    .get(tokenHash, nowIso) as UserRow | undefined;

  if (!row) return null;
  return toSafeUser(row);
}

export async function setSessionCookie(
  rawToken: string,
  expiresAt: Date,
  req?: Request
): Promise<void> {
  const cookieStore = await cookies();
  const secure = await shouldUseSecureCookie(req);
  cookieStore.set(SESSION_COOKIE_NAME, rawToken, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
    secure,
  });
}

export async function clearSessionCookie(req?: Request): Promise<void> {
  const cookieStore = await cookies();
  const secure = await shouldUseSecureCookie(req);
  cookieStore.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 0,
    secure,
  });
}

export async function getCurrentUser(): Promise<SafeUser | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;
  return getUserBySessionToken(token);
}

export async function requireUser(): Promise<SafeUser> {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/");
  }
  return user;
}

export async function getCurrentSessionToken(): Promise<string | null> {
  const cookieStore = await cookies();
  return cookieStore.get(SESSION_COOKIE_NAME)?.value ?? null;
}

/**
 * Simple origin validation to protect state-changing JSON endpoints against CSRF
 * in addition to SameSite=Lax cookies.
 */
export function isSameOriginRequest(req: Request): boolean {
  const origin = req.headers.get("origin");
  if (!origin) return true; // non-browser clients (curl/tests) or same-origin navigation
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  if (!host) return false;
  try {
    const originHost = new URL(origin).host;
    return originHost === host;
  } catch {
    return false;
  }
}
