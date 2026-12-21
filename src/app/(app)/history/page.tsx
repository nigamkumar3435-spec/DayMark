import { HistoryView } from "@/components/history/HistoryView";
import { requireUser } from "@/lib/auth/session";
import { getHistoryData } from "@/lib/db/queries";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "History",
};

export default async function HistoryPage() {
  const user = await requireUser();
  const data = getHistoryData(user, 30);

  return <HistoryView data={data} />;
}
