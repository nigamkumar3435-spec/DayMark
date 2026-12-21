"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  Download,
  Globe,
  HardDriveDownload,
  Loader2,
  LogOut,
  Monitor,
  Moon,
  RefreshCw,
  Smartphone,
  Sparkles,
  Sun,
  Wifi,
  WifiOff,
} from "lucide-react";
import {
  COMMON_TIMEZONES,
  formatTimestampTime,
  getTimezoneLabel,
} from "@/lib/dates";
import { emitDataChanged } from "@/lib/events";
import {
  clearPrivateOfflineState,
  isBrowserOnline,
  queueOfflineMutation,
} from "@/lib/offline/sync";
import type { SafeUser } from "@/lib/types";
import { useOffline } from "../OfflineProvider";
import { useTheme, type ThemePreference } from "../ThemeProvider";
import { useToast } from "../ToastProvider";
import { useCurrentUser } from "../UserContext";

export function SettingsView({
  initialUser,
  isAccountEmpty,
}: {
  initialUser: SafeUser;
  isAccountEmpty: boolean;
}) {
  const router = useRouter();
  const { setUser, todayKey } = useCurrentUser();
  const { theme, setTheme } = useTheme();
  const { toast } = useToast();
  const {
    isOnline,
    pendingCount,
    isSyncing,
    isWarming,
    lastSyncedAt,
    lastWarmedAt,
    canInstallPwa,
    isStandalone,
    syncNow,
    cacheForOffline,
    promptInstall,
  } = useOffline();

  const [name, setName] = useState(initialUser.name);
  const [timezone, setTimezone] = useState(initialUser.timezone);
  const [dailyTaskLimit, setDailyTaskLimit] = useState(
    initialUser.dailyTaskLimit
  );
  const [saving, setSaving] = useState(false);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [pwSaving, setPwSaving] = useState(false);
  const [pwError, setPwError] = useState<string | null>(null);

  const [signingOut, setSigningOut] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [emptyState, setEmptyState] = useState(isAccountEmpty);

  const timezoneOptions = Array.from(
    new Set([timezone, ...COMMON_TIMEZONES])
  ).sort();

  function detectBrowserTimezone() {
    try {
      const detected = Intl.DateTimeFormat().resolvedOptions().timeZone;
      if (detected) {
        setTimezone(detected);
        toast({ message: `Detected ${detected}` });
      }
    } catch {
      toast({ message: "Could not detect timezone.", variant: "error" });
    }
  }

  async function handleSaveSettings(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) {
      toast({ message: "Name cannot be empty.", variant: "error" });
      return;
    }

    setSaving(true);
    const body = {
      name: name.trim(),
      timezone,
      dailyTaskLimit,
    };

    if (!isBrowserOnline()) {
      await queueOfflineMutation({
        entity: "settings",
        method: "PATCH",
        url: "/api/settings",
        body,
      });
      setUser({ ...initialUser, ...body });
      toast({
        message: "Settings saved offline · will sync when online",
        variant: "success",
      });
      setSaving(false);
      return;
    }

    try {
      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const json = (await res.json()) as { user?: SafeUser; error?: string };
      if (!res.ok || !json.user) {
        toast({
          message: json.error ?? "Could not save settings.",
          variant: "error",
        });
        return;
      }
      setUser(json.user);
      toast({ message: "Settings saved", variant: "success" });
      router.refresh();
    } catch {
      toast({ message: "Network error saving settings.", variant: "error" });
    } finally {
      setSaving(false);
    }
  }

  async function handlePasswordChange(e: React.FormEvent) {
    e.preventDefault();
    setPwError(null);
    if (!isBrowserOnline()) {
      setPwError("Connect to the internet to update your password.");
      return;
    }
    if (newPassword.length < 8) {
      setPwError("New password must be at least 8 characters.");
      return;
    }

    setPwSaving(true);
    try {
      const res = await fetch("/api/settings/password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setPwError(json.error ?? "Could not update password.");
        return;
      }
      setCurrentPassword("");
      setNewPassword("");
      toast({ message: "Password updated", variant: "success" });
    } catch {
      setPwError("Network error updating password.");
    } finally {
      setPwSaving(false);
    }
  }

  async function handleLoadSample() {
    if (!isBrowserOnline()) {
      toast({ message: "Connect to the internet to load sample data." });
      return;
    }
    setSeeding(true);
    try {
      const res = await fetch("/api/settings/seed", { method: "POST" });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        toast({
          message: json.error ?? "Could not load sample data.",
          variant: "error",
        });
        return;
      }
      setEmptyState(false);
      emitDataChanged("all");
      toast({ message: "Starter workspace loaded", variant: "success" });
      router.refresh();
    } finally {
      setSeeding(false);
    }
  }

  async function handleSignOut() {
    if (pendingCount > 0 && isBrowserOnline()) {
      await syncNow();
    }
    setSigningOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" }).catch(() => {});
      await clearPrivateOfflineState();
      router.push("/");
      router.refresh();
    } finally {
      setSigningOut(false);
    }
  }

  const themeOptions: {
    id: ThemePreference;
    label: string;
    icon: typeof Sun;
  }[] = [
    { id: "light", label: "Light", icon: Sun },
    { id: "dark", label: "Dark", icon: Moon },
    { id: "system", label: "System", icon: Monitor },
  ];

  return (
    <div className="animate-dm-fade-up space-y-6">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight text-ink sm:text-[28px]">
          Settings
        </h1>
        <p className="mt-1 text-sm text-ink-muted">
          Personalize your daily focus limit, timezone, offline Android setup,
          and account.
        </p>
      </header>

      {/* Android & Offline Mode Card */}
      <section className="dm-card space-y-4 rounded-2xl p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-accent-soft text-accent">
              <Smartphone className="h-4 w-4" />
            </span>
            <div>
              <h2 className="text-sm font-semibold tracking-tight text-ink">
                Android App &amp; Offline Mode
              </h2>
              <p className="text-xs text-ink-subtle">
                Install Daymark on your home screen and keep working with zero
                signal.
              </p>
            </div>
          </div>

          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium ${
              isOnline
                ? "border-accent/30 bg-accent-soft text-accent"
                : "border-amber-300/70 bg-amber-50 text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-300"
            }`}
          >
            {isOnline ? (
              <Wifi className="h-3 w-3" />
            ) : (
              <WifiOff className="h-3 w-3" />
            )}
            {isOnline ? "Online" : "Offline"}
          </span>
        </div>

        <div className="grid gap-3 rounded-xl border border-border-subtle bg-canvas/80 p-3.5 text-xs sm:grid-cols-3">
          <div>
            <p className="text-ink-subtle">Pending sync queue</p>
            <p className="mt-0.5 font-semibold text-ink tabular-nums">
              {pendingCount} {pendingCount === 1 ? "change" : "changes"}
            </p>
          </div>
          <div>
            <p className="text-ink-subtle">Offline cache updated</p>
            <p className="mt-0.5 font-semibold text-ink">
              {lastWarmedAt
                ? formatTimestampTime(lastWarmedAt, timezone)
                : "Not yet cached"}
            </p>
          </div>
          <div>
            <p className="text-ink-subtle">Last synced</p>
            <p className="mt-0.5 font-semibold text-ink">
              {lastSyncedAt
                ? formatTimestampTime(lastSyncedAt, timezone)
                : "Up to date"}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {canInstallPwa ? (
            <button
              type="button"
              onClick={() => void promptInstall()}
              className="dm-accent-btn inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-medium text-white"
            >
              <Download className="h-3.5 w-3.5" />
              Install on Android
            </button>
          ) : isStandalone ? (
            <span className="inline-flex items-center gap-1.5 rounded-xl bg-accent-soft px-3.5 py-2 text-xs font-medium text-accent">
              <CheckCircle2 className="h-3.5 w-3.5" />
              Installed as app
            </span>
          ) : null}

          <button
            type="button"
            disabled={isWarming || !isOnline}
            onClick={() => void cacheForOffline(todayKey)}
            className="inline-flex items-center gap-2 rounded-xl border border-border-subtle bg-canvas px-4 py-2.5 text-xs font-medium text-ink transition-colors hover:bg-surface-muted disabled:opacity-50"
          >
            {isWarming ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <HardDriveDownload className="h-3.5 w-3.5 text-accent" />
            )}
            {isWarming ? "Caching views…" : "Cache all views for offline"}
          </button>

          <button
            type="button"
            disabled={isSyncing || !isOnline}
            onClick={() => void syncNow()}
            className="inline-flex items-center gap-2 rounded-xl border border-border-subtle bg-canvas px-4 py-2.5 text-xs font-medium text-ink transition-colors hover:bg-surface-muted disabled:opacity-50"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${isSyncing ? "animate-spin" : ""}`}
            />
            {isSyncing ? "Syncing…" : "Sync now"}
          </button>
        </div>

        {!canInstallPwa && !isStandalone ? (
          <p className="text-[11.5px] leading-relaxed text-ink-subtle">
            On Android Chrome: tap the <strong className="text-ink">⋮</strong>{" "}
            menu and choose <strong className="text-ink">Install app</strong> or{" "}
            <strong className="text-ink">Add to Home screen</strong>. Note:
            service worker offline mode works over HTTPS or{" "}
            <code className="rounded bg-surface-muted px-1">localhost</code>.
          </p>
        ) : null}
      </section>

      {/* Profile & Planning Form */}
      <form
        onSubmit={(e) => void handleSaveSettings(e)}
        className="dm-card space-y-5 rounded-2xl p-5 sm:p-6"
      >
        <h2 className="text-sm font-semibold tracking-tight text-ink">
          Profile &amp; daily defaults
        </h2>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="settings-name"
              className="mb-1.5 block text-xs font-medium text-ink-muted"
            >
              Display name
            </label>
            <input
              id="settings-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={80}
              className="w-full rounded-xl border border-border-subtle bg-canvas px-3.5 py-2.5 text-sm text-ink focus:border-accent focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-ink-muted">
              Email address
            </label>
            <div className="flex items-center justify-between rounded-xl border border-border-subtle bg-surface-muted/60 px-3.5 py-2.5 text-sm text-ink-muted">
              <span className="truncate">{initialUser.email}</span>
              <span className="ml-2 shrink-0 rounded bg-surface px-1.5 py-0.5 text-[10px] font-medium text-ink-subtle">
                {initialUser.hasGoogle && !initialUser.hasPassword
                  ? "Google"
                  : initialUser.hasGoogle
                    ? "Email + Google"
                    : "Email"}
              </span>
            </div>
          </div>
        </div>

        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <label
              htmlFor="settings-timezone"
              className="flex items-center gap-1.5 text-xs font-medium text-ink-muted"
            >
              <Globe className="h-3.5 w-3.5" />
              Timezone
            </label>
            <button
              type="button"
              onClick={detectBrowserTimezone}
              className="text-xs font-medium text-accent hover:underline"
            >
              Use browser timezone
            </button>
          </div>
          <select
            id="settings-timezone"
            value={timezone}
            onChange={(e) => setTimezone(e.target.value)}
            className="w-full rounded-xl border border-border-subtle bg-canvas px-3.5 py-2.5 text-sm text-ink focus:border-accent focus:outline-none"
          >
            {timezoneOptions.map((tz) => (
              <option key={tz} value={tz}>
                {getTimezoneLabel(tz)}
              </option>
            ))}
          </select>
          <p className="mt-1.5 text-[11.5px] text-ink-subtle">
            Used for &ldquo;Today&rdquo;, habit streak boundaries, and evening
            review dates so days never shift unexpectedly.
          </p>
        </div>

        <div>
          <label
            htmlFor="settings-limit"
            className="mb-1.5 block text-xs font-medium text-ink-muted"
          >
            Daily top-priority limit:{" "}
            <span className="font-semibold text-ink tabular-nums">
              {dailyTaskLimit}
            </span>
          </label>
          <div className="flex flex-wrap gap-1.5">
            {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => setDailyTaskLimit(n)}
                className={`flex h-9 w-9 items-center justify-center rounded-xl border text-xs font-semibold tabular-nums transition-colors ${
                  dailyTaskLimit === n
                    ? "border-accent bg-accent text-white"
                    : "border-border-subtle bg-canvas text-ink-muted hover:text-ink"
                }`}
              >
                {n}
              </button>
            ))}
          </div>
          <p className="mt-1.5 text-[11.5px] text-ink-subtle">
            Recommended: 3 must-do priorities per day.
          </p>
        </div>

        <div className="flex justify-end border-t border-border-subtle pt-4">
          <button
            type="submit"
            disabled={saving}
            className="dm-accent-btn inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-medium text-white disabled:opacity-50"
          >
            {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
            Save settings
          </button>
        </div>
      </form>

      {/* Appearance */}
      <section className="dm-card rounded-2xl p-5 sm:p-6">
        <h2 className="text-sm font-semibold tracking-tight text-ink">
          Appearance
        </h2>
        <div className="mt-3 grid grid-cols-3 gap-2.5">
          {themeOptions.map((opt) => {
            const Icon = opt.icon;
            const active = theme === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setTheme(opt.id)}
                aria-pressed={active}
                className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-3 text-xs font-medium transition-all active:scale-95 ${
                  active
                    ? "border-accent bg-accent-soft text-accent"
                    : "border-border-subtle bg-canvas text-ink-muted hover:text-ink"
                }`}
              >
                <Icon className="h-4 w-4" />
                {opt.label}
              </button>
            );
          })}
        </div>
      </section>

      {/* Change Password */}
      {initialUser.hasPassword ? (
        <form
          onSubmit={(e) => void handlePasswordChange(e)}
          className="dm-card space-y-4 rounded-2xl p-5 sm:p-6"
        >
          <h2 className="text-sm font-semibold tracking-tight text-ink">
            Password
          </h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="pw-current"
                className="mb-1.5 block text-xs font-medium text-ink-muted"
              >
                Current password
              </label>
              <input
                id="pw-current"
                type="password"
                autoComplete="current-password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="w-full rounded-xl border border-border-subtle bg-canvas px-3.5 py-2.5 text-sm text-ink focus:border-accent focus:outline-none"
              />
            </div>
            <div>
              <label
                htmlFor="pw-new"
                className="mb-1.5 block text-xs font-medium text-ink-muted"
              >
                New password
              </label>
              <input
                id="pw-new"
                type="password"
                autoComplete="new-password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="At least 8 characters"
                className="w-full rounded-xl border border-border-subtle bg-canvas px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-subtle focus:border-accent focus:outline-none"
              />
            </div>
          </div>
          {pwError ? (
            <p className="text-xs font-medium text-rose-600 dark:text-rose-400">
              {pwError}
            </p>
          ) : null}
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={pwSaving || !currentPassword || !newPassword}
              className="rounded-xl border border-border-subtle bg-canvas px-4 py-2 text-xs font-medium text-ink transition-colors hover:bg-surface-muted disabled:opacity-50"
            >
              {pwSaving ? "Updating…" : "Update password"}
            </button>
          </div>
        </form>
      ) : null}

      {/* Data & Sign Out */}
      <section className="dm-card space-y-4 rounded-2xl p-5 sm:p-6">
        <h2 className="text-sm font-semibold tracking-tight text-ink">
          Data &amp; session
        </h2>

        <div className="flex flex-wrap items-center gap-2.5">
          <a
            href="/api/settings/export"
            download="daymark-export.json"
            className="inline-flex items-center gap-2 rounded-xl border border-border-subtle bg-canvas px-4 py-2.5 text-xs font-medium text-ink transition-colors hover:bg-surface-muted"
          >
            <Download className="h-3.5 w-3.5" />
            Export JSON backup
          </a>

          {emptyState ? (
            <button
              type="button"
              onClick={() => void handleLoadSample()}
              disabled={seeding}
              className="inline-flex items-center gap-2 rounded-xl border border-border-subtle bg-canvas px-4 py-2.5 text-xs font-medium text-ink transition-colors hover:bg-surface-muted disabled:opacity-50"
            >
              <Sparkles className="h-3.5 w-3.5 text-accent" />
              {seeding ? "Loading…" : "Load sample data"}
            </button>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border-subtle pt-4">
          <p className="text-xs text-ink-subtle">
            Signing out clears cached offline pages on this device.
          </p>
          <button
            type="button"
            onClick={() => void handleSignOut()}
            disabled={signingOut}
            className="inline-flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50/70 px-4 py-2.5 text-xs font-medium text-rose-700 transition-colors hover:bg-rose-100 disabled:opacity-50 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300 dark:hover:bg-rose-500/20"
          >
            {signingOut ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <LogOut className="h-3.5 w-3.5" />
            )}
            Sign out
          </button>
        </div>
      </section>
    </div>
  );
}
