import { NextResponse } from "next/server";
import { checkOrigin, requireApiUser } from "@/lib/api-helpers";
import { getDb } from "@/lib/db";
import { seedSampleDataForUser } from "@/lib/db/seed";

export const runtime = "nodejs";

export async function POST(req: Request) {
  const originError = checkOrigin(req);
  if (originError) return originError;

  const { user, error } = await requireApiUser();
  if (error) return error;

  const db = getDb();
  const taskCount = (
    db
      .prepare("SELECT COUNT(*) AS cnt FROM tasks WHERE userId = ?")
      .get(user.id) as { cnt: number }
  ).cnt;
  const habitCount = (
    db
      .prepare("SELECT COUNT(*) AS cnt FROM habits WHERE userId = ?")
      .get(user.id) as { cnt: number }
  ).cnt;

  if (taskCount > 0 || habitCount > 0) {
    return NextResponse.json(
      {
        error:
          "Starter data can only be loaded into an empty account so existing entries are never mixed.",
      },
      { status: 409 }
    );
  }

  seedSampleDataForUser(user.id, user.timezone, { includeHistory: true });
  return NextResponse.json({ ok: true });
}
