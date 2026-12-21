import { NextResponse } from "next/server";
import {
  checkOrigin,
  formatZodError,
  readJsonBody,
  requireApiUser,
} from "@/lib/api-helpers";
import { carryForwardTasks } from "@/lib/db/queries";
import { carryForwardSchema } from "@/lib/validation";

export const runtime = "nodejs";

export async function POST(req: Request) {
  const originError = checkOrigin(req);
  if (originError) return originError;

  const { user, error } = await requireApiUser();
  if (error) return error;

  const { data: body, error: bodyError } = await readJsonBody(req);
  if (bodyError) return bodyError;

  const parsed = carryForwardSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: formatZodError(parsed.error) },
      { status: 400 }
    );
  }

  const moved = carryForwardTasks(
    user.id,
    parsed.data.taskIds,
    parsed.data.targetDate
  );

  return NextResponse.json({ tasks: moved, movedCount: moved.length });
}
