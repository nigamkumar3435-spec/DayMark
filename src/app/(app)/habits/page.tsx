import { HabitsView } from "@/components/habits/HabitsView";
import { requireUser } from "@/lib/auth/session";
import { getTodayInTimezone } from "@/lib/dates";
import { listHabitsWithStats } from "@/lib/db/queries";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Habits",
};

export default async function HabitsPage() {
  const user = await requireUser();
  const todayKey = getTodayInTimezone(user.timezone);
  const habits = listHabitsWithStats(user.id, todayKey, {
    includeArchived: true,
    streakAnchorDateKey: todayKey,
  });

  return <HabitsView initialHabits={habits} todayKey={todayKey} />;
}
