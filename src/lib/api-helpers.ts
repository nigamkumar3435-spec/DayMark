import { NextResponse } from "next/server";
import type { ZodError } from "zod";
import { getCurrentUser, isSameOriginRequest } from "./auth/session";
import type { SafeUser } from "./types";

export async function requireApiUser(): Promise<
  { user: SafeUser; error: null } | { user: null; error: NextResponse }
> {
  const user = await getCurrentUser();
  if (!user) {
    return {
      user: null,
      error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
    };
  }
  return { user, error: null };
}

export function checkOrigin(req: Request): NextResponse | null {
  if (!isSameOriginRequest(req)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }
  return null;
}

export function formatZodError(error: ZodError): string {
  const first = error.issues[0];
  return first?.message ?? "Invalid input.";
}

export async function readJsonBody(
  req: Request
): Promise<{ data: unknown; error: null } | { data: null; error: NextResponse }> {
  try {
    const data = await req.json();
    return { data, error: null };
  } catch {
    return {
      data: null,
      error: NextResponse.json({ error: "Invalid JSON body." }, { status: 400 }),
    };
  }
}
