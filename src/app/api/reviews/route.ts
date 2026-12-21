import { NextResponse } from "next/server";
import {
  checkOrigin,
  formatZodError,
  readJsonBody,
  requireApiUser,
} from "@/lib/api-helpers";
import { getTodayInTimezone, isValidDateKey } from "@/lib/dates";
import { getDailyReview, upsertDailyReview } from "@/lib/db/queries";
import { upsertReviewSchema } from "@/lib/validation";

export const runtime = "nodejs";

export async function GET(req: Request) {
  const { user, error } = await requireApiUser();
  if (error) return error;

  const url = new URL(req.url);
  const dateParam = url.searchParams.get("date");
  const dateKey = dateParam ?? getTodayInTimezone(user.timezone);

  if (!isValidDateKey(dateKey)) {
    return NextResponse.json(
      { error: "Invalid date parameter." },
      { status: 400 }
    );
  }

  const review = getDailyReview(user.id, dateKey);
  return NextResponse.json({ review, dateKey });
}

export async function PUT(req: Request) {
  const originError = checkOrigin(req);
  if (originError) return originError;

  const { user, error } = await requireApiUser();
  if (error) return error;

  const { data: body, error: bodyError } = await readJsonBody(req);
  if (bodyError) return bodyError;

  const parsed = upsertReviewSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: formatZodError(parsed.error) },
      { status: 400 }
    );
  }

  const review = upsertDailyReview(user.id, parsed.data);
  return NextResponse.json({ review });
}
