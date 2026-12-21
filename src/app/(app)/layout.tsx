import type { ReactNode } from "react";
import { AppShell } from "@/components/AppShell";
import { OfflineProvider } from "@/components/OfflineProvider";
import { UserProvider } from "@/components/UserContext";
import { requireUser } from "@/lib/auth/session";
import { getTodayInTimezone } from "@/lib/dates";
import { countActiveInboxItems } from "@/lib/db/queries";

export const dynamic = "force-dynamic";

export default async function AuthenticatedAppLayout({
  children,
}: {
  children: ReactNode;
}) {
  const user = await requireUser();
  const todayKey = getTodayInTimezone(user.timezone);
  const activeInboxCount = countActiveInboxItems(user.id);

  return (
    <UserProvider
      initialUser={user}
      initialTodayKey={todayKey}
      initialInboxCount={activeInboxCount}
    >
      <OfflineProvider userId={user.id} todayKey={todayKey}>
        <AppShell>{children}</AppShell>
      </OfflineProvider>
    </UserProvider>
  );
}
