import { NextResponse } from "next/server";
import { checkOrigin } from "@/lib/api-helpers";
import {
  createSession,
  setSessionCookie,
  toSafeUser,
} from "@/lib/auth/session";
import { resolveTimezone } from "@/lib/dates";
import { getDb } from "@/lib/db";
import { ensureDemoUser } from "@/lib/db/seed";

export const runtime = "nodejs";

export async function POST(req: Request) {
  const originError = checkOrigin(req);
  if (originError) return originError;

  let timezone = "UTC";
  try {
    const body = (await req.json()) as { timezone?: unknown };
    if (typeof body?.timezone === "string") {
      timezone = resolveTimezone(body.timezone);
    }
  } catch {
    // optional JSON body
  }

  const demo = ensureDemoUser(timezone);
  const db = getDb();
  const userRow = db
    .prepare(`
      SELECT id, name, email, passwordHash, googleId, avatarUrl,
             dailyTaskLimit, timezone, isDemo, createdAt
      FROM users WHERE id = ? LIMIT 1
    `)
    .get(demo.id) as {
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
  };

  const session = createSession(userRow.id);
  await setSessionCookie(session.rawToken, session.expiresAt, req);

  return NextResponse.json({ user: toSafeUser(userRow) });
}
