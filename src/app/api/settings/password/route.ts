import { NextResponse } from "next/server";
import {
  checkOrigin,
  formatZodError,
  readJsonBody,
  requireApiUser,
} from "@/lib/api-helpers";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { getDb } from "@/lib/db";
import { changePasswordSchema } from "@/lib/validation";

export const runtime = "nodejs";

export async function POST(req: Request) {
  const originError = checkOrigin(req);
  if (originError) return originError;

  const { user, error } = await requireApiUser();
  if (error) return error;

  const { data: body, error: bodyError } = await readJsonBody(req);
  if (bodyError) return bodyError;

  const parsed = changePasswordSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: formatZodError(parsed.error) },
      { status: 400 }
    );
  }

  const db = getDb();
  const row = db
    .prepare("SELECT passwordHash FROM users WHERE id = ? LIMIT 1")
    .get(user.id) as { passwordHash: string | null } | undefined;

  if (!row?.passwordHash) {
    return NextResponse.json(
      { error: "This account uses Google sign-in and has no password set." },
      { status: 400 }
    );
  }

  if (!verifyPassword(parsed.data.currentPassword, row.passwordHash)) {
    return NextResponse.json(
      { error: "Current password is incorrect." },
      { status: 400 }
    );
  }

  const nextHash = hashPassword(parsed.data.newPassword);
  db.prepare("UPDATE users SET passwordHash = ? WHERE id = ?").run(
    nextHash,
    user.id
  );

  return NextResponse.json({ ok: true });
}
