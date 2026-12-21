import { NextResponse } from "next/server";
import { checkOrigin, formatZodError, readJsonBody } from "@/lib/api-helpers";
import { hashPassword } from "@/lib/auth/password";
import {
  createSession,
  setSessionCookie,
  toSafeUser,
} from "@/lib/auth/session";
import { resolveTimezone } from "@/lib/dates";
import { getDb, newId } from "@/lib/db";
import { registerSchema } from "@/lib/validation";

export const runtime = "nodejs";

export async function POST(req: Request) {
  const originError = checkOrigin(req);
  if (originError) return originError;

  const { data: body, error: bodyError } = await readJsonBody(req);
  if (bodyError) return bodyError;

  const parsed = registerSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: formatZodError(parsed.error) },
      { status: 400 }
    );
  }

  const email = parsed.data.email.toLowerCase();
  const name = parsed.data.name;
  const timezone = resolveTimezone(parsed.data.timezone);

  const db = getDb();
  const existing = db
    .prepare("SELECT id FROM users WHERE email = ? LIMIT 1")
    .get(email) as { id: string } | undefined;

  if (existing) {
    return NextResponse.json(
      { error: "An account with this email already exists." },
      { status: 409 }
    );
  }

  const userId = newId();
  const passwordHash = hashPassword(parsed.data.password);
  const nowIso = new Date().toISOString();

  db.prepare(`
    INSERT INTO users (
      id, name, email, passwordHash, googleId, avatarUrl,
      dailyTaskLimit, timezone, isDemo, createdAt
    ) VALUES (?, ?, ?, ?, NULL, NULL, 3, ?, 0, ?)
  `).run(userId, name, email, passwordHash, timezone, nowIso);

  const userRow = db
    .prepare(`
      SELECT id, name, email, passwordHash, googleId, avatarUrl,
             dailyTaskLimit, timezone, isDemo, createdAt
      FROM users WHERE id = ? LIMIT 1
    `)
    .get(userId) as {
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

  const session = createSession(userId);
  await setSessionCookie(session.rawToken, session.expiresAt, req);

  return NextResponse.json({ user: toSafeUser(userRow) }, { status: 201 });
}
