"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { onDataChanged } from "@/lib/events";
import type { SafeUser } from "@/lib/types";

interface UserContextValue {
  user: SafeUser;
  setUser: (next: SafeUser) => void;
  todayKey: string;
  inboxCount: number;
  setInboxCount: (count: number) => void;
  refreshInboxCount: () => Promise<void>;
}

const UserContext = createContext<UserContextValue | null>(null);

export function UserProvider({
  initialUser,
  initialTodayKey,
  initialInboxCount,
  children,
}: {
  initialUser: SafeUser;
  initialTodayKey: string;
  initialInboxCount: number;
  children: ReactNode;
}) {
  const [user, setUser] = useState<SafeUser>(initialUser);
  const [inboxCount, setInboxCount] = useState<number>(initialInboxCount);

  const refreshInboxCount = useCallback(async () => {
    try {
      const res = await fetch("/api/inbox?archived=0", { cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json()) as { activeCount?: number };
      if (typeof data.activeCount === "number") {
        setInboxCount(data.activeCount);
      }
    } catch {
      // ignore transient network errors
    }
  }, []);

  useEffect(() => {
    return onDataChanged((scope) => {
      if (scope === "inbox" || scope === "all") {
        void refreshInboxCount();
      }
    });
  }, [refreshInboxCount]);

  return (
    <UserContext.Provider
      value={{
        user,
        setUser,
        todayKey: initialTodayKey,
        inboxCount,
        setInboxCount,
        refreshInboxCount,
      }}
    >
      {children}
    </UserContext.Provider>
  );
}

export function useCurrentUser(): UserContextValue {
  const ctx = useContext(UserContext);
  if (!ctx) {
    throw new Error("useCurrentUser must be used inside UserProvider");
  }
  return ctx;
}
