import { NextResponse } from "next/server";
import {
  checkOrigin,
  formatZodError,
  readJsonBody,
  requireApiUser,
} from "@/lib/api-helpers";
import { getTodayInTimezone } from "@/lib/dates";
import { toggleHabitLog } from "@/lib/db/queries";
import { toggleHabitSchema } from "@/lib/validation";

export const runtime = "nodejs";

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const originError = checkOrigin(req);
  if (originError) return originError;

  const { user, error } = await requireApiUser();
  if (error) return error;

  const { id } = await context.params;
  const { data: body, error: bodyError } = await readJsonBody(req);
  if (bodyError) return bodyError;

  const parsed = toggleHabitSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: formatZodError(parsed.error) },
      { status: 400 }
    );
  }

  const todayKey = getTodayInTimezone(user.timezone);
  const result = toggleHabitLog(
    user.id,
    id,
    parsed.data.date,
    todayKey,
    parsed.data.completed
  );

  if (!result) {
    return NextResponse.json({ error: "Habit not found." }, { status: 404 });
  }

  return NextResponse.json(result);
}
