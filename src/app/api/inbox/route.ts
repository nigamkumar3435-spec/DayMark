import { NextResponse } from "next/server";
import {
  checkOrigin,
  formatZodError,
  readJsonBody,
  requireApiUser,
} from "@/lib/api-helpers";
import {
  countActiveInboxItems,
  createInboxItem,
  listInboxItems,
} from "@/lib/db/queries";
import { INBOX_ITEM_TYPES, type InboxItemType } from "@/lib/types";
import { createInboxItemSchema } from "@/lib/validation";

export const runtime = "nodejs";

export async function GET(req: Request) {
  const { user, error } = await requireApiUser();
  if (error) return error;

  const url = new URL(req.url);
  const archivedParam = url.searchParams.get("archived");
  const typeParam = url.searchParams.get("type");
  const q = url.searchParams.get("q") ?? undefined;

  let archived: boolean | undefined = false;
  if (archivedParam === "1" || archivedParam === "true") archived = true;
  if (archivedParam === "all") archived = undefined;

  let type: InboxItemType | undefined;
  if (
    typeParam &&
    (INBOX_ITEM_TYPES as readonly string[]).includes(typeParam)
  ) {
    type = typeParam as InboxItemType;
  }

  const items = listInboxItems(user.id, { archived, type, query: q });
  const activeCount = countActiveInboxItems(user.id);

  return NextResponse.json({ items, activeCount });
}

export async function POST(req: Request) {
  const originError = checkOrigin(req);
  if (originError) return originError;

  const { user, error } = await requireApiUser();
  if (error) return error;

  const { data: body, error: bodyError } = await readJsonBody(req);
  if (bodyError) return bodyError;

  const parsed = createInboxItemSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: formatZodError(parsed.error) },
      { status: 400 }
    );
  }

  const item = createInboxItem(user.id, parsed.data);
  const activeCount = countActiveInboxItems(user.id);

  return NextResponse.json({ item, activeCount }, { status: 201 });
}
