"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Archive,
  ArchiveRestore,
  Check,
  Flame,
  Pencil,
  Plus,
  Trash2,
  Trophy,
  X,
} from "lucide-react";
import { formatShortDate, formatWeekdayShort, getDateRange } from "@/lib/dates";
import { emitDataChanged, onDataChanged } from "@/lib/events";
import {
  countOutboxEntries,
  deleteHabitCacheItem,
  getHabitsCache,
  putHabitCacheItem,
  replaceHabitsCache,
} from "@/lib/offline/db";
import {
  isBrowserOnline,
  isLikelyNetworkError,
  makeTempId,
  queueOfflineMutation,
} from "@/lib/offline/sync";
import { buildHabitWithStats } from "@/lib/streaks";
import { HABIT_COLORS, type HabitWithStats } from "@/lib/types";
import { useToast } from "../ToastProvider";
import { useCurrentUser } from "../UserContext";

export function HabitsView({
  initialHabits,
  todayKey,
}: {
  initialHabits: HabitWithStats[];
  todayKey: string;
}) {
  const { user } = useCurrentUser();
  const { toast } = useToast();

  const [habits, setHabits] = useState<HabitWithStats[]>(initialHabits);
  const [rangeMode, setRangeMode] = useState<"7" | "30">("7");
  const [showArchived, setShowArchived] = useState(false);

  const [formOpen, setFormOpen] = useState(false);
  const [editingHabit, setEditingHabit] = useState<HabitWithStats | null>(null);
  const [title, setTitle] = useState("");
  const [color, setColor] = useState<string>(HABIT_COLORS[0].hex);
  const [targetDaysPerWeek, setTargetDaysPerWeek] = useState(7);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    void (async () => {
      const pending = await countOutboxEntries();
      if (!isBrowserOnline() || pending > 0) {
        const cached = await getHabitsCache();
        if (cached.length > 0 || !isBrowserOnline()) {
          setHabits(cached);
          return;
        }
      }
      await replaceHabitsCache(initialHabits);
    })();
  }, [initialHabits]);

  const fetchHabits = useCallback(async () => {
    if (!isBrowserOnline()) {
      setHabits(await getHabitsCache());
      return;
    }
    try {
      const res = await fetch("/api/habits?archived=all", { cache: "no-store" });
      if (!res.ok) return;
      const json = (await res.json()) as { habits: HabitWithStats[] };
      setHabits(json.habits);
      await replaceHabitsCache(json.habits);
    } catch {
      setHabits(await getHabitsCache());
    }
  }, []);

  useEffect(() => {
    return onDataChanged((scope) => {
      if (scope === "habits" || scope === "all") {
        void fetchHabits();
      }
    });
  }, [fetchHabits]);

  const activeHabits = habits.filter((h) => !h.isArchived);
  const archivedHabits = habits.filter((h) => h.isArchived);
  const displayedHabits = showArchived ? archivedHabits : activeHabits;

  function openCreate() {
    setEditingHabit(null);
    setTitle("");
    setColor(HABIT_COLORS[0].hex);
    setTargetDaysPerWeek(7);
    setFormError(null);
    setFormOpen(true);
  }

  function openEdit(habit: HabitWithStats) {
    setEditingHabit(habit);
    setTitle(habit.title);
    setColor(habit.color);
    setTargetDaysPerWeek(habit.targetDaysPerWeek);
    setFormError(null);
    setFormOpen(true);
  }

  async function handleSaveHabit(e: React.FormEvent) {
    e.preventDefault();
    const cleanTitle = title.trim();
    if (!cleanTitle) {
      setFormError("Enter a habit name.");
      return;
    }

    setSaving(true);
    setFormError(null);
    const payload = { title: cleanTitle, color, targetDaysPerWeek };

    const saveOffline = async () => {
      if (editingHabit) {
        const updated: HabitWithStats = { ...editingHabit, ...payload };
        await putHabitCacheItem(updated);
        await queueOfflineMutation({
          entity: "habit",
          method: "PATCH",
          url: `/api/habits/${editingHabit.id}`,
          body: payload,
        });
        setHabits((prev) =>
          prev.map((h) => (h.id === editingHabit.id ? updated : h))
        );
        toast({ message: "Updated offline", variant: "success" });
      } else {
        const tempId = makeTempId();
        const emptyHabit: HabitWithStats = buildHabitWithStats(
          {
            id: tempId,
            userId: user.id,
            title: cleanTitle,
            color,
            targetDaysPerWeek,
            isArchived: false,
            createdAt: new Date().toISOString(),
          },
          [],
          todayKey,
          todayKey
        );
        await putHabitCacheItem(emptyHabit);
        await queueOfflineMutation({
          entity: "habit",
          method: "POST",
          url: "/api/habits",
          body: payload,
          tempId,
        });
        setHabits((prev) => [...prev, emptyHabit]);
        toast({ message: "Created offline", variant: "success" });
      }
      setFormOpen(false);
      setEditingHabit(null);
      emitDataChanged("habits");
    };

    if (!isBrowserOnline()) {
      await saveOffline();
      setSaving(false);
      return;
    }

    try {
      const endpoint = editingHabit
        ? `/api/habits/${editingHabit.id}`
        : "/api/habits";
      const method = editingHabit ? "PATCH" : "POST";

      const res = await fetch(endpoint, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = (await res.json()) as {
        habit?: HabitWithStats;
        error?: string;
      };
      if (!res.ok || !json.habit) {
        setFormError(json.error ?? "Could not save habit.");
        return;
      }

      await putHabitCacheItem(json.habit);
      if (editingHabit) {
        setHabits((prev) =>
          prev.map((h) => (h.id === editingHabit.id ? json.habit! : h))
        );
        toast({ message: "Habit updated", variant: "success" });
      } else {
        setHabits((prev) => [...prev, json.habit!]);
        toast({ message: "Habit created", variant: "success" });
      }

      setFormOpen(false);
      setEditingHabit(null);
      emitDataChanged("habits");
    } catch (err) {
      if (isLikelyNetworkError(err)) {
        await saveOffline();
      } else {
        setFormError("Could not save habit.");
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleToggleDay(habit: HabitWithStats, date: string) {
    const existing =
      habit.last30Days.find((d) => d.date === date)?.completed ?? false;
    const nextDone = !existing;

    // Recompute local stats accurately so streaks update even offline!
    const loggedSet = new Set(
      habit.last30Days.filter((d) => d.completed).map((d) => d.date)
    );
    if (nextDone) loggedSet.add(date);
    else loggedSet.delete(date);

    const recomputed = buildHabitWithStats(
      habit,
      loggedSet,
      todayKey,
      todayKey
    );

    setHabits((prev) => prev.map((h) => (h.id === habit.id ? recomputed : h)));
    await putHabitCacheItem(recomputed);

    const body = { date, completed: nextDone };
    if (!isBrowserOnline()) {
      await queueOfflineMutation({
        entity: "habit",
        method: "POST",
        url: `/api/habits/${habit.id}/toggle`,
        body,
      });
      emitDataChanged("habits");
      return;
    }

    try {
      const res = await fetch(`/api/habits/${habit.id}/toggle`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.ok) throw new Error("Failed");
      const json = (await res.json()) as { habit: HabitWithStats };
      if (date === todayKey) {
        setHabits((prev) =>
          prev.map((h) => (h.id === habit.id ? json.habit : h))
        );
        await putHabitCacheItem(json.habit);
      } else {
        await fetchHabits();
      }
      emitDataChanged("habits");
    } catch (err) {
      if (isLikelyNetworkError(err)) {
        await queueOfflineMutation({
          entity: "habit",
          method: "POST",
          url: `/api/habits/${habit.id}/toggle`,
          body,
        });
      } else {
        await fetchHabits();
        toast({ message: "Could not update check-off.", variant: "error" });
      }
    }
  }

  async function handleArchive(habit: HabitWithStats) {
    const nextArchived = !habit.isArchived;
    const updated = { ...habit, isArchived: nextArchived };
    setHabits((prev) => prev.map((h) => (h.id === habit.id ? updated : h)));
    await putHabitCacheItem(updated);

    if (!isBrowserOnline()) {
      await queueOfflineMutation({
        entity: "habit",
        method: "PATCH",
        url: `/api/habits/${habit.id}`,
        body: { isArchived: nextArchived },
      });
      toast({
        message: nextArchived ? "Archived offline" : "Restored offline",
      });
      return;
    }

    try {
      const res = await fetch(`/api/habits/${habit.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isArchived: nextArchived }),
      });
      const json = (await res.json()) as { habit?: HabitWithStats };
      if (!res.ok || !json.habit) {
        await fetchHabits();
        toast({ message: "Could not update habit.", variant: "error" });
        return;
      }
      setHabits((prev) =>
        prev.map((h) => (h.id === habit.id ? json.habit! : h))
      );
      await putHabitCacheItem(json.habit);
      toast({
        message: nextArchived ? "Habit archived" : "Habit restored",
      });
      emitDataChanged("habits");
    } catch (err) {
      if (isLikelyNetworkError(err)) {
        await queueOfflineMutation({
          entity: "habit",
          method: "PATCH",
          url: `/api/habits/${habit.id}`,
          body: { isArchived: nextArchived },
        });
      } else {
        await fetchHabits();
        toast({ message: "Could not update habit.", variant: "error" });
      }
    }
  }

  async function handleDelete(habit: HabitWithStats) {
    setHabits((prev) => prev.filter((h) => h.id !== habit.id));
    await deleteHabitCacheItem(habit.id);

    if (!isBrowserOnline()) {
      await queueOfflineMutation({
        entity: "habit",
        method: "DELETE",
        url: `/api/habits/${habit.id}`,
      });
      toast({ message: "Deleted offline" });
      return;
    }

    try {
      const res = await fetch(`/api/habits/${habit.id}`, { method: "DELETE" });
      if (!res.ok) {
        await fetchHabits();
        toast({ message: "Could not delete habit.", variant: "error" });
        return;
      }
      toast({ message: "Habit deleted" });
      emitDataChanged("habits");
    } catch (err) {
      if (isLikelyNetworkError(err)) {
        await queueOfflineMutation({
          entity: "habit",
          method: "DELETE",
          url: `/api/habits/${habit.id}`,
        });
      } else {
        await fetchHabits();
        toast({ message: "Could not delete habit.", variant: "error" });
      }
    }
  }

  // Fallback range labels if a cached habit is empty
  const default30 = getDateRange(todayKey, 30);

  return (
    <div className="animate-dm-fade-up space-y-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-ink sm:text-[28px]">
            Habits
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            Streaks are computed in your timezone. Tap any dot to log or adjust
            a day.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreate}
          className="dm-accent-btn inline-flex items-center justify-center gap-1.5 self-start rounded-xl px-4 py-2.5 text-xs font-medium text-white sm:self-auto"
        >
          <Plus className="h-4 w-4" />
          New habit
        </button>
      </header>

      {formOpen ? (
        <form
          onSubmit={(e) => void handleSaveHabit(e)}
          className="animate-dm-scale-in dm-card space-y-4 rounded-2xl p-5"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold tracking-tight">
              {editingHabit ? "Edit habit" : "Create habit"}
            </h2>
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              aria-label="Close form"
              className="rounded-lg p-1 text-ink-subtle hover:bg-surface-muted hover:text-ink"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="habit-title"
                className="mb-1.5 block text-xs font-medium text-ink-muted"
              >
                Habit name
              </label>
              <input
                id="habit-title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                maxLength={80}
                placeholder="e.g. Read 20 pages"
                autoFocus
                className="w-full rounded-xl border border-border-subtle bg-canvas px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-subtle focus:border-accent focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="habit-target"
                className="mb-1.5 block text-xs font-medium text-ink-muted"
              >
                Target days per week:{" "}
                <span className="font-semibold text-ink tabular-nums">
                  {targetDaysPerWeek} / 7
                </span>
              </label>
              <div className="flex gap-1.5 pt-1">
                {[1, 2, 3, 4, 5, 6, 7].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setTargetDaysPerWeek(n)}
                    className={`flex h-9 w-9 items-center justify-center rounded-xl border text-xs font-semibold tabular-nums transition-colors ${
                      targetDaysPerWeek === n
                        ? "border-accent bg-accent text-white"
                        : "border-border-subtle bg-canvas text-ink-muted hover:text-ink"
                    }`}
                  >
                    {n}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div>
            <span className="mb-2 block text-xs font-medium text-ink-muted">
              Color
            </span>
            <div className="flex flex-wrap gap-2">
              {HABIT_COLORS.map((c) => {
                const selected = color.toLowerCase() === c.hex.toLowerCase();
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setColor(c.hex)}
                    aria-label={c.label}
                    aria-pressed={selected}
                    className={`flex h-8 w-8 items-center justify-center rounded-full border-2 transition-transform ${
                      selected
                        ? "scale-110 border-ink"
                        : "border-transparent hover:scale-105"
                    }`}
                    style={{ backgroundColor: c.hex }}
                  >
                    {selected ? (
                      <Check className="h-3.5 w-3.5 text-white" strokeWidth={3} />
                    ) : null}
                  </button>
                );
              })}
            </div>
          </div>

          {formError ? (
            <p className="text-xs font-medium text-rose-600 dark:text-rose-400">
              {formError}
            </p>
          ) : null}

          <div className="flex justify-end gap-2 border-t border-border-subtle pt-3">
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="rounded-xl px-3.5 py-2 text-xs font-medium text-ink-muted hover:bg-surface-muted"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="dm-accent-btn rounded-xl px-4 py-2 text-xs font-medium text-white disabled:opacity-50"
            >
              {saving
                ? "Saving…"
                : editingHabit
                  ? "Save changes"
                  : "Create habit"}
            </button>
          </div>
        </form>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex rounded-xl border border-border-subtle bg-surface p-0.5">
          <button
            type="button"
            onClick={() => setShowArchived(false)}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
              !showArchived
                ? "bg-surface-muted text-ink"
                : "text-ink-muted hover:text-ink"
            }`}
          >
            Active ({activeHabits.length})
          </button>
          <button
            type="button"
            onClick={() => setShowArchived(true)}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
              showArchived
                ? "bg-surface-muted text-ink"
                : "text-ink-muted hover:text-ink"
            }`}
          >
            Archived ({archivedHabits.length})
          </button>
        </div>

        <div className="flex rounded-xl border border-border-subtle bg-surface p-0.5">
          <button
            type="button"
            onClick={() => setRangeMode("7")}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
              rangeMode === "7"
                ? "bg-surface-muted text-ink"
                : "text-ink-muted hover:text-ink"
            }`}
          >
            7-day grid
          </button>
          <button
            type="button"
            onClick={() => setRangeMode("30")}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
              rangeMode === "30"
                ? "bg-surface-muted text-ink"
                : "text-ink-muted hover:text-ink"
            }`}
          >
            30-day grid
          </button>
        </div>
      </div>

      {displayedHabits.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border-strong bg-surface/55 px-6 py-12 text-center">
          <p className="text-sm font-medium text-ink-muted">
            {showArchived ? "No archived habits" : "No active habits yet"}
          </p>
          <p className="mt-1 text-xs text-ink-subtle">
            {showArchived
              ? "Habits you archive keep their past history and can be restored anytime."
              : "Start small with 1–3 steady routines you want to check off each day."}
          </p>
        </div>
      ) : (
        <div className="space-y-3.5">
          {displayedHabits.map((habit) => {
            const days = rangeMode === "7" ? habit.last7Days : habit.last30Days;
            return (
              <article
                key={habit.id}
                className="dm-card dm-card-interactive rounded-2xl p-4 sm:p-5"
                style={
                  habit.completedOnDate && !habit.isArchived
                    ? {
                        backgroundImage: `linear-gradient(125deg, ${habit.color}12 0%, var(--dm-surface) 60%)`,
                      }
                    : undefined
                }
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex min-w-0 items-center gap-3">
                    {!habit.isArchived ? (
                      <button
                        type="button"
                        onClick={() => void handleToggleDay(habit, todayKey)}
                        aria-label={
                          habit.completedOnDate
                            ? `Uncheck "${habit.title}" for today`
                            : `Check off "${habit.title}" for today`
                        }
                        aria-pressed={habit.completedOnDate}
                        className={`flex h-9.5 w-9.5 shrink-0 items-center justify-center rounded-full border-2 transition-all active:scale-90 ${
                          habit.completedOnDate
                            ? "animate-dm-pop text-white shadow-xs"
                            : ""
                        }`}
                        style={{
                          borderColor: habit.color,
                          backgroundColor: habit.completedOnDate
                            ? habit.color
                            : "transparent",
                        }}
                      >
                        {habit.completedOnDate ? (
                          <Check className="h-4 w-4" strokeWidth={3} />
                        ) : null}
                      </button>
                    ) : (
                      <span
                        className="h-4 w-4 shrink-0 rounded-full opacity-60"
                        style={{ backgroundColor: habit.color }}
                      />
                    )}

                    <div className="min-w-0">
                      <h3 className="truncate text-[15px] font-semibold tracking-tight text-ink">
                        {habit.title}
                      </h3>
                      <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-subtle">
                        <span className="inline-flex items-center gap-1 font-semibold text-amber-600 tabular-nums dark:text-amber-400">
                          <Flame
                            className={`h-3.5 w-3.5 ${
                              habit.currentStreak >= 3 ? "animate-dm-flame" : ""
                            }`}
                          />
                          {habit.currentStreak}d streak
                        </span>
                        <span className="inline-flex items-center gap-1 tabular-nums">
                          <Trophy className="h-3 w-3" />
                          Best {habit.bestStreak}d
                        </span>
                        <span className="tabular-nums">
                          {habit.weeklyCompleted}/{habit.targetDaysPerWeek} this
                          week
                        </span>
                        <span className="font-medium text-accent tabular-nums">
                          {habit.completionRate30d}% (30d)
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-1 self-end sm:self-auto">
                    <button
                      type="button"
                      onClick={() => openEdit(habit)}
                      aria-label={`Edit "${habit.title}"`}
                      className="flex h-8 w-8 items-center justify-center rounded-lg text-ink-subtle transition-colors hover:bg-surface-muted hover:text-ink"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleArchive(habit)}
                      aria-label={
                        habit.isArchived
                          ? `Restore "${habit.title}"`
                          : `Archive "${habit.title}"`
                      }
                      title={habit.isArchived ? "Restore" : "Archive"}
                      className="flex h-8 w-8 items-center justify-center rounded-lg text-ink-subtle transition-colors hover:bg-surface-muted hover:text-ink"
                    >
                      {habit.isArchived ? (
                        <ArchiveRestore className="h-3.5 w-3.5" />
                      ) : (
                        <Archive className="h-3.5 w-3.5" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDelete(habit)}
                      aria-label={`Delete "${habit.title}"`}
                      title="Delete habit"
                      className="flex h-8 w-8 items-center justify-center rounded-lg text-ink-subtle transition-colors hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/10 dark:hover:text-rose-400"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {rangeMode === "7" ? (
                  <div className="mt-4 grid grid-cols-7 gap-2 border-t border-border-subtle/70 pt-4">
                    {days.map((entry) => {
                      const isTodayDot = entry.date === todayKey;
                      return (
                        <button
                          key={entry.date}
                          type="button"
                          onClick={() =>
                            void handleToggleDay(habit, entry.date)
                          }
                          title={`${formatShortDate(entry.date)} — ${
                            entry.completed ? "Completed" : "Not logged"
                          }`}
                          aria-label={`${habit.title} on ${formatShortDate(
                            entry.date
                          )}: ${entry.completed ? "completed" : "incomplete"}`}
                          aria-pressed={entry.completed}
                          className={`flex flex-col items-center gap-1.5 rounded-xl py-2 transition-all hover:bg-surface-muted active:scale-95 ${
                            isTodayDot ? "bg-surface-muted/75" : ""
                          }`}
                        >
                          <span className="text-[10.5px] font-medium text-ink-subtle">
                            {formatWeekdayShort(entry.date)}
                          </span>
                          <span
                            className={`flex h-6.5 w-6.5 items-center justify-center rounded-full border transition-all ${
                              entry.completed
                                ? "text-white shadow-xs"
                                : "border-border-strong bg-canvas"
                            }`}
                            style={
                              entry.completed
                                ? {
                                    backgroundColor: habit.color,
                                    borderColor: habit.color,
                                  }
                                : undefined
                            }
                          >
                            {entry.completed ? (
                              <Check className="h-3 w-3" strokeWidth={3} />
                            ) : null}
                          </span>
                          <span className="text-[10px] text-ink-subtle tabular-nums">
                            {entry.date.slice(8, 10)}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <div className="mt-4 border-t border-border-subtle/70 pt-4">
                    <div className="grid grid-cols-10 gap-1.5 sm:grid-cols-15">
                      {days.map((entry) => {
                        const isTodayDot = entry.date === todayKey;
                        return (
                          <button
                            key={entry.date}
                            type="button"
                            onClick={() =>
                              void handleToggleDay(habit, entry.date)
                            }
                            title={`${formatShortDate(entry.date)} — ${
                              entry.completed ? "Completed" : "Not logged"
                            }`}
                            aria-label={`${habit.title} on ${formatShortDate(
                              entry.date
                            )}: ${entry.completed ? "completed" : "incomplete"}`}
                            aria-pressed={entry.completed}
                            className={`aspect-square w-full rounded-md border transition-all hover:scale-110 active:scale-90 ${
                              isTodayDot
                                ? "ring-1 ring-ink/35 ring-offset-1 ring-offset-surface"
                                : ""
                            }`}
                            style={
                              entry.completed
                                ? {
                                    backgroundColor: habit.color,
                                    borderColor: habit.color,
                                  }
                                : {
                                    backgroundColor: "var(--dm-surface-muted)",
                                    borderColor: "transparent",
                                  }
                            }
                          />
                        );
                      })}
                    </div>
                    <div className="mt-2 flex items-center justify-between text-[10.5px] text-ink-subtle">
                      <span>
                        {formatShortDate(days[0]?.date ?? default30[0] ?? todayKey)}
                      </span>
                      <span>
                        {habit.loggedCount30d} logged of {habit.targetCount30d}{" "}
                        target
                      </span>
                      <span>Today</span>
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
