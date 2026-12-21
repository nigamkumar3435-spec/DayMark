import { NextResponse } from "next/server";
import {
  checkOrigin,
  formatZodError,
  readJsonBody,
  requireApiUser,
} from "@/lib/api-helpers";
import { getTodayInTimezone } from "@/lib/dates";
import {
  deleteHabit,
  getHabitWithStatsById,
  updateHabit,
} from "@/lib/db/queries";
import { updateHabitSchema } from "@/lib/validation";

export const runtime = "nodejs";

export async function PATCH(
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

  const parsed = updateHabitSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: formatZodError(parsed.error) },
      { status: 400 }
    );
  }

  const updated = updateHabit(user.id, id, parsed.data);
  if (!updated) {
    return NextResponse.json({ error: "Habit not found." }, { status: 404 });
  }

  const todayKey = getTodayInTimezone(user.timezone);
  const habit = getHabitWithStatsById(user.id, id, todayKey, todayKey);
  return NextResponse.json({ habit });
}

export async function DELETE(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const originError = checkOrigin(req);
  if (originError) return originError;

  const { user, error } = await requireApiUser();
  if (error) return error;

  const { id } = await context.params;
  const deleted = deleteHabit(user.id, id);
  if (!deleted) {
    return NextResponse.json({ error: "Habit not found." }, { status: 404 });
  }
  return NextResponse.json({ ok: true });
}
