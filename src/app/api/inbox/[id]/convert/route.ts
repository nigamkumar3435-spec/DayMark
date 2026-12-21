import { NextResponse } from "next/server";
import {
  checkOrigin,
  formatZodError,
  readJsonBody,
  requireApiUser,
} from "@/lib/api-helpers";
import { getTodayInTimezone } from "@/lib/dates";
import {
  convertInboxItemToTask,
  countActiveInboxItems,
} from "@/lib/db/queries";
import { convertInboxSchema } from "@/lib/validation";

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
  let body: unknown = {};
  const text = await req.text();
  if (text.trim()) {
    try {
      body = JSON.parse(text);
    } catch {
      return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
    }
  }

  const parsed = convertInboxSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: formatZodError(parsed.error) },
      { status: 400 }
    );
  }

  const scheduledDate =
    parsed.data.scheduledDate ?? getTodayInTimezone(user.timezone);

  const result = convertInboxItemToTask(user.id, id, {
    scheduledDate,
    isTopPriority: parsed.data.isTopPriority,
    category: parsed.data.category,
    estimatedMins: parsed.data.estimatedMins,
  });

  if (!result) {
    return NextResponse.json(
      { error: "Inbox item not found." },
      { status: 404 }
    );
  }

  const activeCount = countActiveInboxItems(user.id);
  return NextResponse.json({
    task: result.task,
    inboxItem: result.inboxItem,
    activeCount,
  });
}
