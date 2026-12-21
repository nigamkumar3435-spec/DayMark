import { NextResponse } from "next/server";
import {
  checkOrigin,
  formatZodError,
  readJsonBody,
  requireApiUser,
} from "@/lib/api-helpers";
import { toSafeUser } from "@/lib/auth/session";
import { getDb } from "@/lib/db";
import { updateSettingsSchema } from "@/lib/validation";

export const runtime = "nodejs";

export async function GET() {
  const { user, error } = await requireApiUser();
  if (error) return error;
  return NextResponse.json({ user });
}

export async function PATCH(req: Request) {
  const originError = checkOrigin(req);
  if (originError) return originError;

  const { user, error } = await requireApiUser();
  if (error) return error;

  const { data: body, error: bodyError } = await readJsonBody(req);
  if (bodyError) return bodyError;

  const parsed = updateSettingsSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: formatZodError(parsed.error) },
      { status: 400 }
    );
  }

  const db = getDb();
  const nextName = parsed.data.name ?? user.name;
  const nextTimezone = parsed.data.timezone ?? user.timezone;
  const nextLimit = parsed.data.dailyTaskLimit ?? user.dailyTaskLimit;

  db.prepare(`
    UPDATE users
    SET name = ?, timezone = ?, dailyTaskLimit = ?
    WHERE id = ?
  `).run(nextName, nextTimezone, nextLimit, user.id);

  const row = db
    .prepare(`
      SELECT id, name, email, passwordHash, googleId, avatarUrl,
             dailyTaskLimit, timezone, isDemo, createdAt
      FROM users WHERE id = ? LIMIT 1
    `)
    .get(user.id) as {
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

  return NextResponse.json({ user: toSafeUser(row) });
}
