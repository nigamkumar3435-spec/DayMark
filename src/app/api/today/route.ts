import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/api-helpers";
import { getTodayInTimezone, isValidDateKey } from "@/lib/dates";
import { getTodayDashboardData } from "@/lib/db/queries";

export const runtime = "nodejs";

export async function GET(req: Request) {
  const { user, error } = await requireApiUser();
  if (error) return error;

  const url = new URL(req.url);
  const dateParam = url.searchParams.get("date");
  const todayKey = getTodayInTimezone(user.timezone);

  if (dateParam && !isValidDateKey(dateParam)) {
    return NextResponse.json(
      { error: "Invalid date parameter. Expected YYYY-MM-DD." },
      { status: 400 }
    );
  }

  const dateKey = dateParam ?? todayKey;
  const payload = getTodayDashboardData(user, dateKey);
  return NextResponse.json(payload);
}
