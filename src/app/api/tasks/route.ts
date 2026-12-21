import { NextResponse } from "next/server";
import {
  checkOrigin,
  formatZodError,
  readJsonBody,
  requireApiUser,
} from "@/lib/api-helpers";
import { getTodayInTimezone, isValidDateKey } from "@/lib/dates";
import {
  countTopPrioritiesForDate,
  createTask,
  listTasksForDate,
} from "@/lib/db/queries";
import { createTaskSchema } from "@/lib/validation";

export const runtime = "nodejs";

export async function GET(req: Request) {
  const { user, error } = await requireApiUser();
  if (error) return error;

  const url = new URL(req.url);
  const dateParam = url.searchParams.get("date");
  const dateKey = dateParam ?? getTodayInTimezone(user.timezone);
  if (!isValidDateKey(dateKey)) {
    return NextResponse.json(
      { error: "Invalid date parameter. Expected YYYY-MM-DD." },
      { status: 400 }
    );
  }

  const tasks = listTasksForDate(user.id, dateKey);
  return NextResponse.json({ tasks, dateKey });
}

export async function POST(req: Request) {
  const originError = checkOrigin(req);
  if (originError) return originError;

  const { user, error } = await requireApiUser();
  if (error) return error;

  const { data: body, error: bodyError } = await readJsonBody(req);
  if (bodyError) return bodyError;

  const parsed = createTaskSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: formatZodError(parsed.error) },
      { status: 400 }
    );
  }

  const input = parsed.data;
  if (input.isTopPriority && !input.allowOverLimit) {
    const currentCount = countTopPrioritiesForDate(
      user.id,
      input.scheduledDate
    );
    if (currentCount >= user.dailyTaskLimit) {
      return NextResponse.json(
        {
          error: `You already have ${currentCount} top ${
            currentCount === 1 ? "priority" : "priorities"
          } for this day (limit: ${user.dailyTaskLimit}).`,
          code: "TOP_PRIORITY_LIMIT",
          limit: user.dailyTaskLimit,
          currentCount,
        },
        { status: 409 }
      );
    }
  }

  const task = createTask(user.id, {
    title: input.title,
    notes: input.notes,
    scheduledDate: input.scheduledDate,
    isTopPriority: input.isTopPriority,
    category: input.category,
    estimatedMins: input.estimatedMins,
  });

  return NextResponse.json({ task }, { status: 201 });
}
