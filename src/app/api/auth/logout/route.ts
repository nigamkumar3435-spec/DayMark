import { NextResponse } from "next/server";
import { checkOrigin } from "@/lib/api-helpers";
import {
  clearSessionCookie,
  deleteSessionByToken,
  getCurrentSessionToken,
} from "@/lib/auth/session";

export const runtime = "nodejs";

export async function POST(req: Request) {
  const originError = checkOrigin(req);
  if (originError) return originError;

  const token = await getCurrentSessionToken();
  if (token) {
    deleteSessionByToken(token);
  }
  await clearSessionCookie(req);

  return NextResponse.json({ ok: true });
}
