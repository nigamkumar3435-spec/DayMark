import { NextResponse } from "next/server";
import {
  checkOrigin,
  formatZodError,
  readJsonBody,
  requireApiUser,
} from "@/lib/api-helpers";
import {
  countTopPrioritiesForDate,
  deleteTask,
  getTaskByIdForUser,
  updateTask,
} from "@/lib/db/queries";
import { updateTaskSchema } from "@/lib/validation";

export const runtime = "nodejs";

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { user, error } = await requireApiUser();
  if (error) return error;

  const { id } = await context.params;
  const task = getTaskByIdForUser(user.id, id);
  if (!task) {
    return NextResponse.json({ error: "Task not found." }, { status: 404 });
  }
  return NextResponse.json({ task });
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const originError = checkOrigin(req);
  if (originError) return originError;

  const { user, error } = await requireApiUser();
  if (error) return error;

  const { id } = await context.params;
  const existing = getTaskByIdForUser(user.id, id);
  if (!existing) {
    return NextResponse.json({ error: "Task not found." }, { status: 404 });
  }

  const { data: body, error: bodyError } = await readJsonBody(req);
  if (bodyError) return bodyError;

  const parsed = updateTaskSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: formatZodError(parsed.error) },
      { status: 400 }
    );
  }

  const patch = parsed.data;
  const targetDate = patch.scheduledDate ?? existing.scheduledDate;
  const becomingTopPriority =
    patch.isTopPriority === true &&
    (!existing.isTopPriority || targetDate !== existing.scheduledDate);

  if (becomingTopPriority && !patch.allowOverLimit) {
    const currentCount = countTopPrioritiesForDate(user.id, targetDate, id);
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

  const updated = updateTask(user.id, id, {
    title: patch.title,
    notes: patch.notes,
    scheduledDate: patch.scheduledDate,
    isTopPriority: patch.isTopPriority,
    category: patch.category,
    estimatedMins: patch.estimatedMins,
    isCompleted: patch.isCompleted,
    sortOrder: patch.sortOrder,
  });

  return NextResponse.json({ task: updated });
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
  const deleted = deleteTask(user.id, id);
  if (!deleted) {
    return NextResponse.json({ error: "Task not found." }, { status: 404 });
  }
  return NextResponse.json({ ok: true });
}
