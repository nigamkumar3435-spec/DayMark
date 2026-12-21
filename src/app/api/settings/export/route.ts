import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/api-helpers";
import { getDb } from "@/lib/db";

export const runtime = "nodejs";

export async function GET() {
  const { user, error } = await requireApiUser();
  if (error) return error;

  const db = getDb();
  const tasks = db
    .prepare("SELECT * FROM tasks WHERE userId = ? ORDER BY scheduledDate DESC")
    .all(user.id);
  const inboxItems = db
    .prepare("SELECT * FROM inbox_items WHERE userId = ? ORDER BY createdAt DESC")
    .all(user.id);
  const habits = db
    .prepare("SELECT * FROM habits WHERE userId = ? ORDER BY createdAt ASC")
    .all(user.id);
  const habitLogs = db
    .prepare("SELECT * FROM habit_logs WHERE userId = ? ORDER BY loggedDate DESC")
    .all(user.id);
  const dailyReviews = db
    .prepare("SELECT * FROM daily_reviews WHERE userId = ? ORDER BY reviewDate DESC")
    .all(user.id);

  const exportPayload = {
    exportedAt: new Date().toISOString(),
    app: "Daymark",
    user: {
      name: user.name,
      email: user.email,
      timezone: user.timezone,
      dailyTaskLimit: user.dailyTaskLimit,
      createdAt: user.createdAt,
    },
    tasks,
    inboxItems,
    habits,
    habitLogs,
    dailyReviews,
  };

  return new NextResponse(JSON.stringify(exportPayload, null, 2), {
    status: 200,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": 'attachment; filename="daymark-export.json"',
      "Cache-Control": "no-store",
    },
  });
}
