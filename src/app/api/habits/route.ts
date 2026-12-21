import { NextResponse } from "next/server";
import {
  checkOrigin,
  formatZodError,
  readJsonBody,
  requireApiUser,
} from "@/lib/api-helpers";
import { getTodayInTimezone, isValidDateKey } from "@/lib/dates";
import {
  createHabit,
  getHabitWithStatsById,
  listHabitsWithStats,
} from "@/lib/db/queries";
import { createHabitSchema } from "@/lib/validation";

export const runtime = "nodejs";

export async function GET(req: Request) {
  const { user, error } = await requireApiUser();
  if (error) return error;

  const url = new URL(req.url);
  const includeArchived = url.searchParams.get("archived") === "all";
  const dateParam = url.searchParams.get("date");
  const todayKey = getTodayInTimezone(user.timezone);

  if (dateParam && !isValidDateKey(dateParam)) {
    return NextResponse.json(
      { error: "Invalid date parameter." },
      { status: 400 }
    );
  }

  const refDate = dateParam ?? todayKey;
  const habits = listHabitsWithStats(user.id, refDate, {
    includeArchived,
    streakAnchorDateKey: todayKey,
  });

  return NextResponse.json({ habits, todayKey, referenceDate: refDate });
}

export async function POST(req: Request) {
  const originError = checkOrigin(req);
  if (originError) return originError;

  const { user, error } = await requireApiUser();
  if (error) return error;

  const { data: body, error: bodyError } = await readJsonBody(req);
  if (bodyError) return bodyError;

  const parsed = createHabitSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: formatZodError(parsed.error) },
      { status: 400 }
    );
  }

  const created = createHabit(user.id, parsed.data);
  const todayKey = getTodayInTimezone(user.timezone);
  const habit = getHabitWithStatsById(user.id, created.id, todayKey, todayKey);

  return NextResponse.json({ habit }, { status: 201 });
}
