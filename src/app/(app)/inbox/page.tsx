import { InboxView } from "@/components/inbox/InboxView";
import { requireUser } from "@/lib/auth/session";
import { countActiveInboxItems, listInboxItems } from "@/lib/db/queries";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Inbox",
};

export default async function InboxPage() {
  const user = await requireUser();
  const items = listInboxItems(user.id, { archived: false });
  const activeCount = countActiveInboxItems(user.id);

  return (
    <InboxView initialItems={items} initialActiveCount={activeCount} />
  );
}
