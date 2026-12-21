import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/api-helpers";
import { isValidDateKey } from "@/lib/dates";
import { getHistoryData } from "@/lib/db/queries";

export const runtime = "nodejs";

export async function GET(req: Request) {
  const { user, error } = await requireApiUser();
  if (error) return error;

  const url = new URL(req.url);
  const daysRaw = Number.parseInt(url.searchParams.get("days") ?? "30", 10);
  const days =
    Number.isFinite(daysRaw) && daysRaw >= 7 && daysRaw <= 90 ? daysRaw : 30;
  const endParam = url.searchParams.get("end");

  if (endParam && !isValidDateKey(endParam)) {
    return NextResponse.json(
      { error: "Invalid end date parameter." },
      { status: 400 }
    );
  }

  const payload = getHistoryData(user, days, endParam ?? undefined);
  return NextResponse.json(payload);
}
