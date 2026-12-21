import { NextResponse } from "next/server";
import {
  checkOrigin,
  formatZodError,
  readJsonBody,
  requireApiUser,
} from "@/lib/api-helpers";
import {
  countActiveInboxItems,
  deleteInboxItem,
  updateInboxItem,
} from "@/lib/db/queries";
import { updateInboxItemSchema } from "@/lib/validation";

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

  const parsed = updateInboxItemSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: formatZodError(parsed.error) },
      { status: 400 }
    );
  }

  const item = updateInboxItem(user.id, id, parsed.data);
  if (!item) {
    return NextResponse.json(
      { error: "Inbox item not found." },
      { status: 404 }
    );
  }
  const activeCount = countActiveInboxItems(user.id);
  return NextResponse.json({ item, activeCount });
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
  const deleted = deleteInboxItem(user.id, id);
  if (!deleted) {
    return NextResponse.json(
      { error: "Inbox item not found." },
      { status: 404 }
    );
  }
  const activeCount = countActiveInboxItems(user.id);
  return NextResponse.json({ ok: true, activeCount });
}
