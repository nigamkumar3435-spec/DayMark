"use client";

import { Suspense, useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import {
  CalendarDays,
  Inbox,
  Repeat,
  Settings,
  Sun,
  Moon,
  Plus,
  History,
  Command,
  WifiOff,
  RefreshCw,
  Download,
} from "lucide-react";
import { onOpenQuickCapture } from "@/lib/events";
import { DaymarkLogo } from "./DaymarkLogo";
import { useOffline } from "./OfflineProvider";
import { QuickCaptureModal } from "./QuickCaptureModal";
import { useTheme } from "./ThemeProvider";
import { useCurrentUser } from "./UserContext";

const NAV_ITEMS = [
  { href: "/today", label: "Today", icon: CalendarDays },
  { href: "/inbox", label: "Inbox", icon: Inbox, showBadge: true },
  { href: "/habits", label: "Habits", icon: Repeat },
  { href: "/history", label: "History", icon: History },
  { href: "/settings", label: "Settings", icon: Settings },
];

function CaptureParamWatcher({
  onTrigger,
}: {
  onTrigger: () => void;
}) {
  const searchParams = useSearchParams();
  const hasTriggeredRef = useState(() => ({ fired: false }))[0];
  useEffect(() => {
    if (searchParams.get("capture") === "1" && !hasTriggeredRef.fired) {
      hasTriggeredRef.fired = true;
      onTrigger();
    } else if (searchParams.get("capture") !== "1") {
      hasTriggeredRef.fired = false;
    }
  }, [searchParams, onTrigger, hasTriggeredRef]);
  return null;
}

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { user, inboxCount } = useCurrentUser();
  const { resolvedTheme, toggleTheme } = useTheme();
  const { isOnline, pendingCount, isSyncing, canInstallPwa, syncNow, promptInstall } =
    useOffline();

  const [captureOpen, setCaptureOpen] = useState(false);
  const [captureTab, setCaptureTab] = useState<"task" | "inbox">("task");

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCaptureTab(pathname.startsWith("/inbox") ? "inbox" : "task");
        setCaptureOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [pathname]);

  useEffect(() => {
    return onOpenQuickCapture((tab) => {
      setCaptureTab(tab);
      setCaptureOpen(true);
    });
  }, []);

  const initials = user.name
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("");

  const showSyncBadge = !isOnline || pendingCount > 0 || isSyncing;

  return (
    <div className="dm-ambient-bg min-h-dvh text-ink">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[238px] flex-col border-r border-border-subtle bg-surface/75 backdrop-blur-xl md:flex">
        <div className="flex items-center justify-between px-4 pt-5 pb-4">
          <Link
            href="/today"
            className="flex items-center gap-2.5 rounded-xl py-1 pr-2 transition-transform hover:scale-[1.01] active:scale-[0.98]"
          >
            <DaymarkLogo size={26} />
            <span className="text-[15.5px] font-semibold tracking-tight text-ink">
              Daymark
            </span>
          </Link>
        </div>

        {/* Quick Capture trigger */}
        <div className="px-3 pb-3">
          <button
            type="button"
            onClick={() => {
              setCaptureTab(pathname.startsWith("/inbox") ? "inbox" : "task");
              setCaptureOpen(true);
            }}
            className="flex w-full items-center justify-between rounded-xl border border-border-subtle bg-surface px-3 py-2.5 text-xs font-medium text-ink-muted shadow-xs transition-all hover:border-accent/40 hover:text-ink active:scale-[0.98]"
          >
            <span className="flex items-center gap-2">
              <span className="flex h-4.5 w-4.5 items-center justify-center rounded-md bg-accent-soft text-accent">
                <Plus className="h-3 w-3" strokeWidth={2.8} />
              </span>
              Quick capture
            </span>
            <kbd className="flex items-center gap-0.5 rounded border border-border-subtle bg-surface-muted px-1.5 py-0.5 text-[10px] font-medium text-ink-subtle">
              <Command className="h-2.5 w-2.5" />K
            </kbd>
          </button>
        </div>

        {/* Primary nav */}
        <nav aria-label="Primary navigation" className="flex-1 space-y-1 px-3">
          {NAV_ITEMS.filter((item) => item.href !== "/settings").map((item) => {
            const Icon = item.icon;
            const active =
              pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`group flex items-center justify-between rounded-xl px-3 py-2.5 text-[13.5px] font-medium transition-all active:scale-[0.98] ${
                  active
                    ? "bg-gradient-to-r from-accent-soft to-transparent text-accent ring-1 ring-accent/20"
                    : "text-ink-muted hover:bg-surface-muted/80 hover:text-ink"
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon
                    className={`h-4 w-4 shrink-0 transition-transform group-hover:scale-105 ${
                      active ? "text-accent" : ""
                    }`}
                    strokeWidth={active ? 2.3 : 1.9}
                  />
                  {item.label}
                </span>
                {item.showBadge && inboxCount > 0 ? (
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10.5px] font-semibold tabular-nums ${
                      active
                        ? "bg-accent text-white"
                        : "bg-surface-muted text-ink-subtle"
                    }`}
                  >
                    {inboxCount}
                  </span>
                ) : null}
              </Link>
            );
          })}
        </nav>

        {/* Bottom utility area */}
        <div className="space-y-2 border-t border-border-subtle p-3">
          {showSyncBadge ? (
            <button
              type="button"
              onClick={() => void syncNow()}
              className={`flex w-full items-center gap-2 rounded-xl border px-3 py-2 text-[11.5px] font-medium transition-colors ${
                !isOnline
                  ? "border-amber-300/70 bg-amber-50/80 text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/12 dark:text-amber-300"
                  : "border-accent/30 bg-accent-soft text-accent"
              }`}
            >
              {isSyncing ? (
                <RefreshCw className="h-3.5 w-3.5 shrink-0 animate-spin" />
              ) : !isOnline ? (
                <WifiOff className="h-3.5 w-3.5 shrink-0" />
              ) : (
                <RefreshCw className="h-3.5 w-3.5 shrink-0" />
              )}
              <span className="truncate">
                {isSyncing
                  ? "Syncing changes…"
                  : !isOnline
                    ? pendingCount > 0
                      ? `Offline · ${pendingCount} queued`
                      : "Offline mode active"
                    : `Sync ${pendingCount} pending`}
              </span>
            </button>
          ) : null}

          {canInstallPwa ? (
            <button
              type="button"
              onClick={() => void promptInstall()}
              className="flex w-full items-center gap-2 rounded-xl border border-border-subtle bg-surface px-3 py-2 text-[11.5px] font-medium text-ink transition-colors hover:border-accent/40 hover:bg-accent-soft hover:text-accent"
            >
              <Download className="h-3.5 w-3.5 shrink-0" />
              Install Daymark app
            </button>
          ) : null}

          <div className="flex items-center gap-1">
            <Link
              href="/settings"
              className={`flex flex-1 items-center gap-2.5 rounded-xl px-2.5 py-2 text-[13px] font-medium transition-colors ${
                pathname.startsWith("/settings")
                  ? "bg-accent-soft text-accent"
                  : "text-ink-muted hover:bg-surface-muted hover:text-ink"
              }`}
            >
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-emerald-500 to-teal-600 text-[11px] font-semibold text-white shadow-xs">
                {initials || "D"}
              </span>
              <span className="truncate">{user.name}</span>
            </Link>
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={`Switch to ${resolvedTheme === "dark" ? "light" : "dark"} mode`}
              title={`Switch to ${resolvedTheme === "dark" ? "light" : "dark"} mode`}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-ink-muted transition-colors hover:bg-surface-muted hover:text-ink"
            >
              {resolvedTheme === "dark" ? (
                <Sun className="h-4 w-4" />
              ) : (
                <Moon className="h-4 w-4" />
              )}
            </button>
          </div>
          {user.isDemo ? (
            <div className="px-2.5 pb-0.5 text-[10.5px] text-ink-subtle">
              Demo workspace · Offline-ready
            </div>
          ) : null}
        </div>
      </aside>

      {/* Mobile top bar */}
      <header className="pt-safe sticky top-0 z-20 flex items-center justify-between border-b border-border-subtle bg-canvas/85 px-4 pb-2.5 backdrop-blur-xl md:hidden">
        <Link href="/today" className="flex items-center gap-2">
          <DaymarkLogo size={24} />
          <span className="text-[15.5px] font-semibold tracking-tight">
            Daymark
          </span>
        </Link>
        <div className="flex items-center gap-1.5">
          {showSyncBadge ? (
            <button
              type="button"
              onClick={() => void syncNow()}
              className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[10.5px] font-medium ${
                !isOnline
                  ? "border-amber-300/70 bg-amber-50 text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-300"
                  : "border-accent/30 bg-accent-soft text-accent"
              }`}
            >
              {isSyncing ? (
                <RefreshCw className="h-3 w-3 animate-spin" />
              ) : !isOnline ? (
                <WifiOff className="h-3 w-3" />
              ) : (
                <RefreshCw className="h-3 w-3" />
              )}
              <span>
                {!isOnline
                  ? pendingCount > 0
                    ? `Offline (${pendingCount})`
                    : "Offline"
                  : isSyncing
                    ? "Syncing"
                    : `${pendingCount}`}
              </span>
            </button>
          ) : null}
          {canInstallPwa ? (
            <button
              type="button"
              onClick={() => void promptInstall()}
              aria-label="Install Daymark app"
              className="flex h-9 items-center gap-1 rounded-xl border border-accent/30 bg-accent-soft px-2.5 text-[11px] font-medium text-accent"
            >
              <Download className="h-3.5 w-3.5" />
              Install
            </button>
          ) : null}
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={`Switch to ${resolvedTheme === "dark" ? "light" : "dark"} mode`}
            className="flex h-9 w-9 items-center justify-center rounded-xl text-ink-muted transition-colors hover:bg-surface-muted hover:text-ink"
          >
            {resolvedTheme === "dark" ? (
              <Sun className="h-[18px] w-[18px]" />
            ) : (
              <Moon className="h-[18px] w-[18px]" />
            )}
          </button>
        </div>
      </header>

      {/* Main content area */}
      <main className="min-h-dvh pb-24 md:pl-[238px] md:pb-12">
        <div className="mx-auto max-w-3xl px-4 py-6 sm:px-6 md:px-10 md:py-10">
          {children}
        </div>
      </main>

      {/* Mobile floating Quick Capture button */}
      <button
        type="button"
        onClick={() => {
          setCaptureTab(pathname.startsWith("/inbox") ? "inbox" : "task");
          setCaptureOpen(true);
        }}
        aria-label="Quick capture task or note"
        className="dm-accent-btn fixed right-4 bottom-21 z-30 flex h-13.5 w-13.5 items-center justify-center rounded-2xl text-white md:hidden"
      >
        <Plus className="h-6 w-6" strokeWidth={2.5} />
      </button>

      {/* Mobile bottom tab bar */}
      <nav
        aria-label="Mobile navigation"
        className="pb-safe fixed inset-x-0 bottom-0 z-30 flex items-center justify-around border-t border-border-subtle bg-surface/90 px-1 pt-1.5 backdrop-blur-xl md:hidden"
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active =
            pathname === item.href || pathname.startsWith(`${item.href}/`);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`relative flex min-h-[50px] min-w-[58px] flex-col items-center justify-center gap-0.5 rounded-xl px-2 py-1 text-[10.5px] font-medium transition-all active:scale-95 ${
                active ? "text-accent" : "text-ink-subtle"
              }`}
            >
              <span
                className={`relative flex h-7 w-11 items-center justify-center rounded-full transition-colors ${
                  active ? "bg-accent-soft" : ""
                }`}
              >
                <Icon className="h-[19px] w-[19px]" strokeWidth={active ? 2.3 : 1.8} />
                {item.showBadge && inboxCount > 0 ? (
                  <span className="absolute -top-0.5 right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-accent px-1 text-[9.5px] font-bold text-white tabular-nums">
                    {inboxCount > 9 ? "9+" : inboxCount}
                  </span>
                ) : null}
              </span>
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>

      <QuickCaptureModal
        open={captureOpen}
        defaultTab={captureTab}
        onClose={() => setCaptureOpen(false)}
      />
      <Suspense fallback={null}>
        <CaptureParamWatcher
          onTrigger={() => {
            setCaptureTab("task");
            setCaptureOpen(true);
          }}
        />
      </Suspense>
    </div>
  );
}
