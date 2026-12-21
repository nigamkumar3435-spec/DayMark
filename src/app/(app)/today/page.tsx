import { TodayDashboard } from "@/components/today/TodayDashboard";
import { requireUser } from "@/lib/auth/session";
import {
  getCurrentHourInTimezone,
  getTodayInTimezone,
  isValidDateKey,
} from "@/lib/dates";
import { getTodayDashboardData } from "@/lib/db/queries";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Today",
};

export default async function TodayPage({
  searchParams,
}: {
  searchParams: Promise<{ date?: string }>;
}) {
  const user = await requireUser();
  const params = await searchParams;
  const todayKey = getTodayInTimezone(user.timezone);
  const dateKey =
    params.date && isValidDateKey(params.date) ? params.date : todayKey;
  const initialData = getTodayDashboardData(user, dateKey);
  const initialHour = getCurrentHourInTimezone(user.timezone);

  return (
    <TodayDashboard initialData={initialData} initialHour={initialHour} />
  );
}
