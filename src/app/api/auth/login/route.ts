import { NextResponse } from "next/server";
import { checkOrigin, formatZodError, readJsonBody } from "@/lib/api-helpers";
import { verifyPassword } from "@/lib/auth/password";
import {
  createSession,
  setSessionCookie,
  toSafeUser,
} from "@/lib/auth/session";
import { getDb } from "@/lib/db";
import { loginSchema } from "@/lib/validation";

export const runtime = "nodejs";

export async function POST(req: Request) {
  const originError = checkOrigin(req);
  if (originError) return originError;

  const { data: body, error: bodyError } = await readJsonBody(req);
  if (bodyError) return bodyError;

  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: formatZodError(parsed.error) },
      { status: 400 }
    );
  }

  const email = parsed.data.email.toLowerCase();
  const db = getDb();

  const userRow = db
    .prepare(`
      SELECT id, name, email, passwordHash, googleId, avatarUrl,
             dailyTaskLimit, timezone, isDemo, createdAt
      FROM users WHERE email = ? LIMIT 1
    `)
    .get(email) as
    | {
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
    | undefined;

  if (!userRow || !verifyPassword(parsed.data.password, userRow.passwordHash)) {
    return NextResponse.json(
      { error: "Incorrect email or password." },
      { status: 401 }
    );
  }

  const session = createSession(userRow.id);
  await setSessionCookie(session.rawToken, session.expiresAt, req);

  return NextResponse.json({ user: toSafeUser(userRow) });
}
