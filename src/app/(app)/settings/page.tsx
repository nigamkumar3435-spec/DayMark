import { SettingsView } from "@/components/settings/SettingsView";
import { requireUser } from "@/lib/auth/session";
import { getDb } from "@/lib/db";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Settings",
};

export default async function SettingsPage() {
  const user = await requireUser();
  const db = getDb();
  const taskCount = (
    db
      .prepare("SELECT COUNT(*) AS cnt FROM tasks WHERE userId = ?")
      .get(user.id) as { cnt: number }
  ).cnt;
  const habitCount = (
    db
      .prepare("SELECT COUNT(*) AS cnt FROM habits WHERE userId = ?")
      .get(user.id) as { cnt: number }
  ).cnt;

  return (
    <SettingsView
      initialUser={user}
      isAccountEmpty={taskCount === 0 && habitCount === 0}
    />
  );
}
