"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { countOutboxEntries, getMeta, setMeta } from "@/lib/offline/db";
import {
  flushOutbox,
  isBrowserOnline,
  onOutboxChanged,
  warmOfflineCache,
} from "@/lib/offline/sync";
import { useToast } from "./ToastProvider";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

interface OfflineContextValue {
  isOnline: boolean;
  pendingCount: number;
  isSyncing: boolean;
  lastSyncedAt: string | null;
  lastWarmedAt: string | null;
  isWarming: boolean;
  canInstallPwa: boolean;
  isStandalone: boolean;
  syncNow: () => Promise<void>;
  cacheForOffline: (todayKey: string) => Promise<void>;
  promptInstall: () => Promise<boolean>;
}

const OfflineContext = createContext<OfflineContextValue | null>(null);

export function OfflineProvider({
  userId,
  todayKey,
  children,
}: {
  userId: string;
  todayKey: string;
  children: ReactNode;
}) {
  const { toast } = useToast();
  const [isOnline, setIsOnline] = useState(true);
  const [pendingCount, setPendingCount] = useState(0);
  const [isSyncing, setIsSyncing] = useState(false);
  const [isWarming, setIsWarming] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [lastWarmedAt, setLastWarmedAt] = useState<string | null>(null);
  const [installEvent, setInstallEvent] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [isStandalone, setIsStandalone] = useState(false);
  const warmedSessionRef = useRef(false);

  const refreshMeta = useCallback(async () => {
    const [count, synced, warmed] = await Promise.all([
      countOutboxEntries(),
      getMeta<string>("lastSyncedAt"),
      getMeta<string>("lastWarmedAt"),
    ]);
    setPendingCount(count);
    setLastSyncedAt(synced);
    setLastWarmedAt(warmed);
  }, []);

  const syncNow = useCallback(async () => {
    if (!isBrowserOnline()) {
      toast({
        message: "Still offline — changes stay safely saved on this device.",
      });
      return;
    }
    setIsSyncing(true);
    try {
      const res = await flushOutbox();
      setPendingCount(res.remaining);
      if (res.authRequired) {
        toast({
          message: "Sign in again to sync your offline changes.",
          variant: "error",
        });
      } else if (res.synced > 0) {
        const syncedAt = await getMeta<string>("lastSyncedAt");
        setLastSyncedAt(syncedAt);
        toast({
          message: `Synced ${res.synced} offline ${
            res.synced === 1 ? "change" : "changes"
          }`,
          variant: "success",
        });
      }
    } finally {
      setIsSyncing(false);
    }
  }, [toast]);

  const cacheForOffline = useCallback(
    async (dateKey: string) => {
      if (!isBrowserOnline()) {
        toast({ message: "Connect once to cache screens for offline use." });
        return;
      }
      setIsWarming(true);
      try {
        const ok = await warmOfflineCache(dateKey);
        if (ok) {
          const warmedAt = await getMeta<string>("lastWarmedAt");
          setLastWarmedAt(warmedAt);
          toast({
            message: "All Daymark views cached for offline use",
            variant: "success",
          });
        } else {
          toast({
            message: "Could not cache offline data right now.",
            variant: "error",
          });
        }
      } finally {
        setIsWarming(false);
      }
    },
    [toast]
  );

  const promptInstall = useCallback(async (): Promise<boolean> => {
    if (!installEvent) return false;
    try {
      await installEvent.prompt();
      const choice = await installEvent.userChoice;
      setInstallEvent(null);
      if (choice.outcome === "accepted") {
        toast({ message: "Installing Daymark…", variant: "success" });
        return true;
      }
      return false;
    } catch {
      return false;
    }
  }, [installEvent, toast]);

  // Initial setup: online status, standalone mode, outbox count, account isolation check
  useEffect(() => {
    setIsOnline(isBrowserOnline());
    const standalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      (window.navigator as Navigator & { standalone?: boolean }).standalone ===
        true;
    setIsStandalone(standalone);

    void (async () => {
      const cachedUserId = await getMeta<string>("userId");
      if (cachedUserId && cachedUserId !== userId) {
        // Different user signed in on same device -> keep caches isolated
        const { clearPrivateOfflineState } = await import("@/lib/offline/sync");
        await clearPrivateOfflineState();
      }
      await setMeta("userId", userId);
      await refreshMeta();

      if (isBrowserOnline()) {
        const pending = await countOutboxEntries();
        if (pending > 0) {
          void syncNow();
        }
        // Automatically warm offline shell once per authenticated session
        if (!warmedSessionRef.current) {
          warmedSessionRef.current = true;
          const ok = await warmOfflineCache(todayKey);
          if (ok) {
            setLastWarmedAt(await getMeta<string>("lastWarmedAt"));
          }
        }
      }
    })();
  }, [userId, todayKey, refreshMeta, syncNow]);

  // Listeners for connectivity, SW Background Sync, outbox updates, and Android install prompt
  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      void syncNow();
    };
    const handleOffline = () => {
      setIsOnline(false);
    };
    const handleVisibility = () => {
      if (document.visibilityState === "visible" && isBrowserOnline()) {
        void countOutboxEntries().then((cnt) => {
          setPendingCount(cnt);
          if (cnt > 0) void syncNow();
        });
      }
    };
    const handleInstallPrompt = (e: Event) => {
      e.preventDefault();
      setInstallEvent(e as BeforeInstallPromptEvent);
    };
    const handleInstalled = () => {
      setInstallEvent(null);
      setIsStandalone(true);
      toast({ message: "Daymark installed on your device", variant: "success" });
    };
    const handleSwMessage = (event: MessageEvent) => {
      if (event.data?.type === "RUN_SYNC" && isBrowserOnline()) {
        void syncNow();
      }
    };

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    document.addEventListener("visibilitychange", handleVisibility);
    window.addEventListener("beforeinstallprompt", handleInstallPrompt);
    window.addEventListener("appinstalled", handleInstalled);
    navigator.serviceWorker?.addEventListener("message", handleSwMessage);
    const unsubOutbox = onOutboxChanged((count) => {
      if (typeof count === "number") setPendingCount(count);
      else void refreshMeta();
    });

    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
      document.removeEventListener("visibilitychange", handleVisibility);
      window.removeEventListener("beforeinstallprompt", handleInstallPrompt);
      window.removeEventListener("appinstalled", handleInstalled);
      navigator.serviceWorker?.removeEventListener("message", handleSwMessage);
      unsubOutbox();
    };
  }, [syncNow, refreshMeta, toast]);

  return (
    <OfflineContext.Provider
      value={{
        isOnline,
        pendingCount,
        isSyncing,
        lastSyncedAt,
        lastWarmedAt,
        isWarming,
        canInstallPwa: Boolean(installEvent) && !isStandalone,
        isStandalone,
        syncNow,
        cacheForOffline,
        promptInstall,
      }}
    >
      {children}
    </OfflineContext.Provider>
  );
}

export function useOffline(): OfflineContextValue {
  const ctx = useContext(OfflineContext);
  if (!ctx) {
    throw new Error("useOffline must be used inside OfflineProvider");
  }
  return ctx;
}
