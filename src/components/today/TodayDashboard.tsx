"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowRight,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Flame,
  Plus,
  Sparkles,
  Star,
  Clock,
  CheckCircle2,
  Loader2,
  MoonStar,
  Sunrise,
  Sun,
  Sunset,
} from "lucide-react";
import {
  addDays,
  formatDayTitle,
  formatLongDate,
  formatTimestampTime,
  getGreetingForHour,
} from "@/lib/dates";
import { emitDataChanged, onDataChanged } from "@/lib/events";
import {
  countOutboxEntries,
  getTodayCache,
  saveTodayCache,
} from "@/lib/offline/db";
import {
  isBrowserOnline,
  isLikelyNetworkError,
  makeTempId,
  queueOfflineMutation,
} from "@/lib/offline/sync";
import {
  CATEGORY_META,
  MOOD_META,
  REVIEW_MOODS,
  TASK_CATEGORIES,
  type DailyReviewRecord,
  type HabitWithStats,
  type ReviewMood,
  type TaskCategory,
  type TaskRecord,
} from "@/lib/types";
import { ConfettiBurst } from "../ConfettiBurst";
import { ProgressRing } from "../ProgressRing";
import { useToast } from "../ToastProvider";
import { useCurrentUser } from "../UserContext";
import { TaskEditModal } from "./TaskEditModal";
import { TaskRow } from "./TaskRow";

export interface TodayDashboardPayload {
  dateKey: string;
  todayKey: string;
  yesterdayKey: string;
  dailyTaskLimit: number;
  timezone: string;
  tasks: TaskRecord[];
  yesterdayUnfinished: TaskRecord[];
  habits: HabitWithStats[];
  review: DailyReviewRecord | null;
  activeInboxCount: number;
}

export function TodayDashboard({
  initialData,
  initialHour,
}: {
  initialData: TodayDashboardPayload;
  initialHour: number;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const { user, setInboxCount } = useCurrentUser();

  const [data, setData] = useState<TodayDashboardPayload>(initialData);
  const [loadingDate, setLoadingDate] = useState(false);
  const [confettiKey, setConfettiKey] = useState(0);

  // Quick-add inline task form state
  const [quickTitle, setQuickTitle] = useState("");
  const [quickCategory, setQuickCategory] = useState<TaskCategory>("work");
  const [quickMins, setQuickMins] = useState("");
  const [quickIsPriority, setQuickIsPriority] = useState(false);
  const [addingTask, setAddingTask] = useState(false);
  const [quickError, setQuickError] = useState<string | null>(null);
  const [guardrailWarning, setGuardrailWarning] = useState<{
    message: string;
    pendingAction: "add" | "promote";
    taskId?: string;
  } | null>(null);

  const [editingTask, setEditingTask] = useState<TaskRecord | null>(null);

  // Evening review
  const [reviewExpanded, setReviewExpanded] = useState(
    Boolean(initialData.review) || initialHour >= 17
  );
  const [mood, setMood] = useState<ReviewMood>(
    initialData.review?.mood ?? "good"
  );
  const [wins, setWins] = useState(initialData.review?.wins ?? "");
  const [blockers, setBlockers] = useState(initialData.review?.blockers ?? "");
  const [tomorrowNote, setTomorrowNote] = useState(
    initialData.review?.tomorrowNote ?? ""
  );
  const [savingReview, setSavingReview] = useState(false);

  const quickInputRef = useRef<HTMLInputElement>(null);

  const syncReviewForm = useCallback((review: DailyReviewRecord | null) => {
    setMood(review?.mood ?? "good");
    setWins(review?.wins ?? "");
    setBlockers(review?.blockers ?? "");
    setTomorrowNote(review?.tomorrowNote ?? "");
  }, []);

  const updateAndCache = useCallback(
    (updater: (prev: TodayDashboardPayload) => TodayDashboardPayload) => {
      setData((prev) => {
        const next = updater(prev);
        void saveTodayCache(next);
        return next;
      });
    },
    []
  );

  const fetchDashboard = useCallback(
    async (dateKey: string, silent = false) => {
      if (!silent) setLoadingDate(true);
      try {
        if (!isBrowserOnline()) {
          const cached = await getTodayCache(dateKey);
          if (cached) {
            setData(cached);
            setInboxCount(cached.activeInboxCount);
            if (!silent) syncReviewForm(cached.review);
          }
          return;
        }
        const res = await fetch(
          `/api/today?date=${encodeURIComponent(dateKey)}`,
          { cache: "no-store" }
        );
        if (!res.ok) return;
        const payload = (await res.json()) as TodayDashboardPayload;
        setData(payload);
        setInboxCount(payload.activeInboxCount);
        void saveTodayCache(payload);
        if (!silent) {
          syncReviewForm(payload.review);
          if (payload.review) setReviewExpanded(true);
        }
      } catch {
        const cached = await getTodayCache(dateKey);
        if (cached) {
          setData(cached);
          setInboxCount(cached.activeInboxCount);
          if (!silent) syncReviewForm(cached.review);
        }
      } finally {
        if (!silent) setLoadingDate(false);
      }
    },
    [setInboxCount, syncReviewForm]
  );

  // Hydrate offline snapshot on reload if offline or unsynced changes exist
  useEffect(() => {
    void (async () => {
      const pending = await countOutboxEntries();
      if (!isBrowserOnline() || pending > 0) {
        const cached = await getTodayCache(initialData.dateKey);
        if (cached) {
          setData(cached);
          setInboxCount(cached.activeInboxCount);
          syncReviewForm(cached.review);
          return;
        }
      }
      setData(initialData);
      syncReviewForm(initialData.review);
      void saveTodayCache(initialData);
    })();
  }, [initialData, setInboxCount, syncReviewForm]);

  useEffect(() => {
    return onDataChanged((scope) => {
      if (scope === "tasks" || scope === "habits" || scope === "all") {
        void fetchDashboard(data.dateKey, true);
      }
    });
  }, [data.dateKey, fetchDashboard]);

  const navigateToDate = useCallback(
    (nextDate: string) => {
      setGuardrailWarning(null);
      setQuickError(null);
      const url =
        nextDate === data.todayKey ? "/today" : `/today?date=${nextDate}`;
      if (isBrowserOnline()) {
        router.push(url, { scroll: false });
      }
      void fetchDashboard(nextDate, false);
    },
    [data.todayKey, fetchDashboard, router]
  );

  const topPriorities = useMemo(
    () => data.tasks.filter((t) => t.isTopPriority),
    [data.tasks]
  );
  const remainingTasks = useMemo(
    () => data.tasks.filter((t) => !t.isTopPriority),
    [data.tasks]
  );

  const completedCount = data.tasks.filter((t) => t.isCompleted).length;
  const unfinishedTasks = data.tasks.filter((t) => !t.isCompleted);
  const habitsDoneCount = data.habits.filter((h) => h.completedOnDate).length;
  const totalTrackable = data.tasks.length + data.habits.length;
  const doneTrackable = completedCount + habitsDoneCount;

  const tomorrowKey = addDays(data.dateKey, 1);
  const isToday = data.dateKey === data.todayKey;
  const isOverLimit = topPriorities.length > user.dailyTaskLimit;
  const isAtLimit = topPriorities.length >= user.dailyTaskLimit;
  const greeting = getGreetingForHour(initialHour);

  const TimeIcon =
    initialHour < 11 ? Sunrise : initialHour < 17 ? Sun : Sunset;

  const allTopDone =
    topPriorities.length > 0 && topPriorities.every((t) => t.isCompleted);

  function maybeCelebrate(nextTasks: TaskRecord[], nextHabits: HabitWithStats[], toggledTop: boolean) {
    const prevTopDone =
      topPriorities.length > 0 && topPriorities.every((t) => t.isCompleted);
    const nextTop = nextTasks.filter((t) => t.isTopPriority);
    const nowTopDone =
      nextTop.length > 0 && nextTop.every((t) => t.isCompleted);

    const prevHabitsDone =
      data.habits.length > 0 && data.habits.every((h) => h.completedOnDate);
    const nowHabitsDone =
      nextHabits.length > 0 && nextHabits.every((h) => h.completedOnDate);

    if ((!prevTopDone && nowTopDone) || (!prevHabitsDone && nowHabitsDone)) {
      setConfettiKey((k) => k + 1);
      toast({
        message: !prevTopDone && nowTopDone
          ? "All top priorities complete — amazing focus!"
          : "All daily habits checked off today!",
        variant: "success",
      });
    } else if (toggledTop) {
      setConfettiKey((k) => k + 1);
    }
  }

  // Offline-aware Task Toggle
  async function handleToggleTask(task: TaskRecord) {
    const nextCompleted = !task.isCompleted;
    const nextTasks = data.tasks.map((t) =>
      t.id === task.id
        ? {
            ...t,
            isCompleted: nextCompleted,
            completedAt: nextCompleted ? new Date().toISOString() : null,
          }
        : t
    );

    updateAndCache((prev) => ({ ...prev, tasks: nextTasks }));
    if (nextCompleted) {
      maybeCelebrate(nextTasks, data.habits, task.isTopPriority);
    }

    if (!isBrowserOnline()) {
      await queueOfflineMutation({
        entity: "task",
        method: "PATCH",
        url: `/api/tasks/${task.id}`,
        body: { isCompleted: nextCompleted },
      });
      return;
    }

    try {
      const res = await fetch(`/api/tasks/${task.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isCompleted: nextCompleted }),
      });
      if (!res.ok) throw new Error("Failed");
      const json = (await res.json()) as { task: TaskRecord };
      updateAndCache((prev) => ({
        ...prev,
        tasks: prev.tasks.map((t) => (t.id === task.id ? json.task : t)),
      }));
    } catch (err) {
      if (isLikelyNetworkError(err)) {
        await queueOfflineMutation({
          entity: "task",
          method: "PATCH",
          url: `/api/tasks/${task.id}`,
          body: { isCompleted: nextCompleted },
        });
        toast({ message: "Saved offline · queued to sync" });
      } else {
        updateAndCache((prev) => ({
          ...prev,
          tasks: prev.tasks.map((t) => (t.id === task.id ? task : t)),
        }));
        toast({ message: "Could not update task.", variant: "error" });
      }
    }
  }

  // Toggle Top Priority
  async function handleTogglePriority(task: TaskRecord, allowOverLimit = false) {
    const nextPriority = !task.isTopPriority;
    setGuardrailWarning(null);

    if (!isBrowserOnline()) {
      if (nextPriority && !allowOverLimit && topPriorities.length >= user.dailyTaskLimit) {
        setGuardrailWarning({
          message: `You already have ${topPriorities.length} top priorities (limit: ${user.dailyTaskLimit}).`,
          pendingAction: "promote",
          taskId: task.id,
        });
        return;
      }
      updateAndCache((prev) => ({
        ...prev,
        tasks: prev.tasks.map((t) =>
          t.id === task.id ? { ...t, isTopPriority: nextPriority } : t
        ),
      }));
      await queueOfflineMutation({
        entity: "task",
        method: "PATCH",
        url: `/api/tasks/${task.id}`,
        body: { isTopPriority: nextPriority, allowOverLimit },
      });
      toast({
        message: nextPriority
          ? "Pinned offline to Top Priorities"
          : "Moved to Remaining Tasks",
      });
      return;
    }

    try {
      const res = await fetch(`/api/tasks/${task.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          isTopPriority: nextPriority,
          allowOverLimit,
        }),
      });
      const json = (await res.json()) as {
        task?: TaskRecord;
        error?: string;
        code?: string;
      };

      if (res.status === 409 && json.code === "TOP_PRIORITY_LIMIT") {
        setGuardrailWarning({
          message:
            json.error ??
            `You already have ${user.dailyTaskLimit} top priorities.`,
          pendingAction: "promote",
          taskId: task.id,
        });
        return;
      }

      if (!res.ok || !json.task) {
        toast({
          message: json.error ?? "Could not update priority.",
          variant: "error",
        });
        return;
      }

      const updatedTask = json.task;
      updateAndCache((prev) => ({
        ...prev,
        tasks: prev.tasks.map((t) => (t.id === task.id ? updatedTask : t)),
      }));
      toast({
        message: nextPriority
          ? "Pinned to Top Priorities"
          : "Moved to Remaining Tasks",
      });
    } catch (err) {
      if (isLikelyNetworkError(err)) {
        updateAndCache((prev) => ({
          ...prev,
          tasks: prev.tasks.map((t) =>
            t.id === task.id ? { ...t, isTopPriority: nextPriority } : t
          ),
        }));
        await queueOfflineMutation({
          entity: "task",
          method: "PATCH",
          url: `/api/tasks/${task.id}`,
          body: { isTopPriority: nextPriority, allowOverLimit },
        });
      } else {
        toast({ message: "Could not update task.", variant: "error" });
      }
    }
  }

  // Reorder inside section
  async function handleMoveTask(
    task: TaskRecord,
    direction: "up" | "down",
    list: TaskRecord[]
  ) {
    const index = list.findIndex((t) => t.id === task.id);
    const swapIndex = direction === "up" ? index - 1 : index + 1;
    if (index === -1 || swapIndex < 0 || swapIndex >= list.length) return;

    const reordered = [...list];
    const [moved] = reordered.splice(index, 1);
    if (!moved) return;
    reordered.splice(swapIndex, 0, moved);

    const otherList = data.tasks.filter(
      (t) => t.isTopPriority !== task.isTopPriority
    );
    const orderedIds = reordered.map((t) => t.id);

    const nextSection = reordered.map((t, i) => ({ ...t, sortOrder: i }));
    const merged = task.isTopPriority
      ? [...nextSection, ...otherList]
      : [...otherList, ...nextSection];

    updateAndCache((prev) => ({ ...prev, tasks: merged }));

    const body = { scheduledDate: data.dateKey, orderedIds };
    if (!isBrowserOnline()) {
      await queueOfflineMutation({
        entity: "task",
        method: "POST",
        url: "/api/tasks/reorder",
        body,
      });
      return;
    }

    try {
      const res = await fetch("/api/tasks/reorder", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.ok) throw new Error("Failed");
    } catch (err) {
      if (isLikelyNetworkError(err)) {
        await queueOfflineMutation({
          entity: "task",
          method: "POST",
          url: "/api/tasks/reorder",
          body,
        });
      } else {
        void fetchDashboard(data.dateKey, true);
        toast({ message: "Could not reorder tasks.", variant: "error" });
      }
    }
  }

  // Add task inline (offline-capable)
  async function handleAddTask(options?: {
    overrideLimit?: boolean;
    forceRegular?: boolean;
  }) {
    const cleanTitle = quickTitle.trim();
    if (!cleanTitle) {
      setQuickError("Enter a task title.");
      quickInputRef.current?.focus();
      return;
    }

    const mins = quickMins.trim() ? Number.parseInt(quickMins.trim(), 10) : null;
    if (mins !== null && (!Number.isFinite(mins) || mins < 1 || mins > 1440)) {
      setQuickError("Estimate must be between 1 and 1440 min.");
      return;
    }

    setAddingTask(true);
    setQuickError(null);
    const isTop = options?.forceRegular ? false : quickIsPriority;
    const payload = {
      title: cleanTitle,
      scheduledDate: data.dateKey,
      category: quickCategory,
      estimatedMins: mins,
      isTopPriority: isTop,
      allowOverLimit: Boolean(options?.overrideLimit),
    };

    const addLocallyAndQueue = async () => {
      const tempId = makeTempId();
      const nowIso = new Date().toISOString();
      const optimisticTask: TaskRecord = {
        id: tempId,
        userId: user.id,
        title: payload.title,
        notes: "",
        scheduledDate: payload.scheduledDate,
        isTopPriority: payload.isTopPriority,
        category: payload.category,
        estimatedMins: payload.estimatedMins,
        isCompleted: false,
        completedAt: null,
        sortOrder: data.tasks.length,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      updateAndCache((prev) => ({
        ...prev,
        tasks: [...prev.tasks, optimisticTask],
      }));
      await queueOfflineMutation({
        entity: "task",
        method: "POST",
        url: "/api/tasks",
        body: payload,
        tempId,
      });
      setQuickTitle("");
      setQuickMins("");
      setQuickIsPriority(false);
      setGuardrailWarning(null);
      toast({
        message: "Added offline · will sync when online",
        variant: "success",
      });
    };

    if (!isBrowserOnline()) {
      if (isTop && !options?.overrideLimit && topPriorities.length >= user.dailyTaskLimit) {
        setGuardrailWarning({
          message: `You already have ${topPriorities.length} top priorities (limit: ${user.dailyTaskLimit}).`,
          pendingAction: "add",
        });
        setAddingTask(false);
        return;
      }
      await addLocallyAndQueue();
      setAddingTask(false);
      return;
    }

    try {
      const res = await fetch("/api/tasks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = (await res.json()) as {
        task?: TaskRecord;
        error?: string;
        code?: string;
      };

      if (res.status === 409 && json.code === "TOP_PRIORITY_LIMIT") {
        setGuardrailWarning({
          message:
            json.error ??
            `You already have ${user.dailyTaskLimit} top priorities.`,
          pendingAction: "add",
        });
        return;
      }

      if (!res.ok || !json.task) {
        setQuickError(json.error ?? "Could not add task.");
        return;
      }

      updateAndCache((prev) => ({
        ...prev,
        tasks: [...prev.tasks, json.task!],
      }));
      setQuickTitle("");
      setQuickMins("");
      setQuickIsPriority(false);
      setGuardrailWarning(null);
      toast({
        message: isTop ? "Added to Top Priorities" : "Task added",
        variant: "success",
      });
    } catch (err) {
      if (isLikelyNetworkError(err)) {
        await addLocallyAndQueue();
      } else {
        setQuickError("Could not add task.");
      }
    } finally {
      setAddingTask(false);
    }
  }

  // Carry forward tasks
  async function handleCarryForward(
    taskIds: string[],
    targetDate: string,
    label: string,
    originDate: string
  ) {
    const moveLocally = async () => {
      if (originDate === data.yesterdayKey && targetDate === data.todayKey) {
        const moved = data.yesterdayUnfinished.filter((t) =>
          taskIds.includes(t.id)
        );
        updateAndCache((prev) => ({
          ...prev,
          yesterdayUnfinished: prev.yesterdayUnfinished.filter(
            (t) => !taskIds.includes(t.id)
          ),
          tasks: [
            ...prev.tasks,
            ...moved.map((t) => ({
              ...t,
              scheduledDate: targetDate,
              isCompleted: false,
            })),
          ],
        }));
      } else if (originDate === data.dateKey && targetDate !== data.dateKey) {
        const moved = data.tasks.filter((t) => taskIds.includes(t.id));
        updateAndCache((prev) => ({
          ...prev,
          tasks: prev.tasks.filter((t) => !taskIds.includes(t.id)),
        }));
        const targetCached = await getTodayCache(targetDate);
        if (targetCached) {
          await saveTodayCache({
            ...targetCached,
            tasks: [
              ...targetCached.tasks,
              ...moved.map((t) => ({
                ...t,
                scheduledDate: targetDate,
                isCompleted: false,
              })),
            ],
          });
        }
      }
      await queueOfflineMutation({
        entity: "task",
        method: "POST",
        url: "/api/tasks/carry-forward",
        body: { taskIds, targetDate },
      });
      toast({ message: `${label} (queued offline)`, variant: "success" });
    };

    if (!isBrowserOnline()) {
      await moveLocally();
      return;
    }

    try {
      const res = await fetch("/api/tasks/carry-forward", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ taskIds, targetDate }),
      });
      if (!res.ok) throw new Error("Failed");

      await fetchDashboard(data.dateKey, true);
      toast({
        message: label,
        variant: "success",
        actionLabel: "Undo",
        onAction: () => {
          void fetch("/api/tasks/carry-forward", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ taskIds, targetDate: originDate }),
          }).then(() => fetchDashboard(data.dateKey, true));
        },
      });
    } catch (err) {
      if (isLikelyNetworkError(err)) {
        await moveLocally();
      } else {
        toast({ message: "Could not move task.", variant: "error" });
      }
    }
  }

  // Save edited task
  async function handleSaveEdit(
    taskId: string,
    patch: {
      title: string;
      notes: string;
      scheduledDate: string;
      category: TaskCategory;
      estimatedMins: number | null;
      isTopPriority: boolean;
      allowOverLimit?: boolean;
    }
  ): Promise<{ ok: boolean; code?: string; error?: string }> {
    const applyOffline = async () => {
      updateAndCache((prev) => ({
        ...prev,
        tasks:
          patch.scheduledDate === prev.dateKey
            ? prev.tasks.map((t) =>
                t.id === taskId ? { ...t, ...patch } : t
              )
            : prev.tasks.filter((t) => t.id !== taskId),
      }));
      await queueOfflineMutation({
        entity: "task",
        method: "PATCH",
        url: `/api/tasks/${taskId}`,
        body: patch,
      });
      toast({ message: "Saved offline", variant: "success" });
      return { ok: true };
    };

    if (!isBrowserOnline()) return applyOffline();

    try {
      const res = await fetch(`/api/tasks/${taskId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      const json = (await res.json()) as {
        task?: TaskRecord;
        error?: string;
        code?: string;
      };
      if (!res.ok) {
        return { ok: false, code: json.code, error: json.error };
      }
      await fetchDashboard(data.dateKey, true);
      toast({ message: "Task saved", variant: "success" });
      return { ok: true };
    } catch (err) {
      if (isLikelyNetworkError(err)) return applyOffline();
      return { ok: false, error: "Could not save task." };
    }
  }

  async function handleDeleteTask(taskId: string) {
    updateAndCache((prev) => ({
      ...prev,
      tasks: prev.tasks.filter((t) => t.id !== taskId),
    }));
    if (!isBrowserOnline()) {
      await queueOfflineMutation({
        entity: "task",
        method: "DELETE",
        url: `/api/tasks/${taskId}`,
      });
      toast({ message: "Deleted offline · will sync" });
      return;
    }

    try {
      const res = await fetch(`/api/tasks/${taskId}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Failed");
      toast({ message: "Task deleted" });
    } catch (err) {
      if (isLikelyNetworkError(err)) {
        await queueOfflineMutation({
          entity: "task",
          method: "DELETE",
          url: `/api/tasks/${taskId}`,
        });
      } else {
        void fetchDashboard(data.dateKey, true);
        toast({ message: "Could not delete task.", variant: "error" });
      }
    }
  }

  // Offline-aware Habit Toggle with instant streak feedback
  async function handleToggleHabit(habit: HabitWithStats) {
    const nextDone = !habit.completedOnDate;
    const nextHabits = data.habits.map((h) =>
      h.id === habit.id
        ? {
            ...h,
            completedOnDate: nextDone,
            currentStreak: nextDone
              ? h.currentStreak + (isToday ? 1 : 0)
              : Math.max(0, h.currentStreak - (isToday ? 1 : 0)),
          }
        : h
    );
    updateAndCache((prev) => ({ ...prev, habits: nextHabits }));
    if (nextDone) {
      maybeCelebrate(data.tasks, nextHabits, false);
    }

    const body = { date: data.dateKey, completed: nextDone };
    if (!isBrowserOnline()) {
      await queueOfflineMutation({
        entity: "habit",
        method: "POST",
        url: `/api/habits/${habit.id}/toggle`,
        body,
      });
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
      updateAndCache((prev) => ({
        ...prev,
        habits: prev.habits.map((h) => (h.id === habit.id ? json.habit : h)),
      }));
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
        updateAndCache((prev) => ({
          ...prev,
          habits: prev.habits.map((h) => (h.id === habit.id ? habit : h)),
        }));
        toast({ message: "Could not update habit.", variant: "error" });
      }
    }
  }

  // Offline-aware Evening Review Save
  async function handleSaveReview(e: React.FormEvent) {
    e.preventDefault();
    setSavingReview(true);
    const body = {
      reviewDate: data.dateKey,
      mood,
      wins,
      blockers,
      tomorrowNote,
    };

    const saveOffline = async () => {
      const optimisticReview: DailyReviewRecord = {
        id: data.review?.id ?? makeTempId(),
        userId: user.id,
        reviewDate: data.dateKey,
        mood,
        wins,
        blockers,
        tomorrowNote,
        createdAt: new Date().toISOString(),
      };
      updateAndCache((prev) => ({ ...prev, review: optimisticReview }));
      await queueOfflineMutation({
        entity: "review",
        method: "PUT",
        url: "/api/reviews",
        body,
      });
      toast({
        message: "Evening review saved offline",
        variant: "success",
      });
    };

    if (!isBrowserOnline()) {
      await saveOffline();
      setSavingReview(false);
      return;
    }

    try {
      const res = await fetch("/api/reviews", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const json = (await res.json()) as {
        review?: DailyReviewRecord;
        error?: string;
      };
      if (!res.ok || !json.review) {
        toast({
          message: json.error ?? "Could not save evening review.",
          variant: "error",
        });
        return;
      }
      updateAndCache((prev) => ({ ...prev, review: json.review! }));
      setConfettiKey((k) => k + 1);
      toast({ message: "Evening review saved", variant: "success" });
    } catch (err) {
      if (isLikelyNetworkError(err)) {
        await saveOffline();
      } else {
        toast({ message: "Could not save review.", variant: "error" });
      }
    } finally {
      setSavingReview(false);
    }
  }

  async function handleLoadStarterData() {
    if (!isBrowserOnline()) {
      toast({ message: "Connect to the internet to load starter data." });
      return;
    }
    const res = await fetch("/api/settings/seed", { method: "POST" });
    if (res.ok) {
      await fetchDashboard(data.dateKey, false);
      emitDataChanged("all");
      toast({ message: "Loaded starter workspace", variant: "success" });
    } else {
      const json = (await res.json()) as { error?: string };
      toast({
        message: json.error ?? "Could not load starter data.",
        variant: "error",
      });
    }
  }

  const dayTitle = formatDayTitle(data.dateKey, data.todayKey);
  const fullDateLabel = formatLongDate(data.dateKey);

  return (
    <div
      className={`animate-dm-fade-up space-y-7 transition-opacity ${
        loadingDate ? "opacity-70" : ""
      }`}
    >
      <ConfettiBurst triggerKey={confettiKey} />

      {/* Hero Date Header Card */}
      <header className="dm-card relative overflow-hidden rounded-3xl p-5 sm:p-6">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-14 -right-12 h-40 w-40 rounded-full bg-gradient-to-br from-emerald-400/20 via-teal-400/10 to-amber-300/15 blur-2xl"
        />

        <div className="relative flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <ProgressRing value={doneTrackable} total={totalTrackable} size={62} strokeWidth={5.5} />

            <div>
              <p className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-subtle">
                <TimeIcon className="h-3.5 w-3.5 text-amber-500" />
                {isToday
                  ? `${greeting}, ${user.name.split(" ")[0]}`
                  : "Daily view"}
              </p>
              <div className="mt-0.5 flex flex-wrap items-baseline gap-2">
                <h1 className="text-2xl font-semibold tracking-tight text-ink sm:text-[28px]">
                  {dayTitle}
                </h1>
                <span className="text-sm text-ink-subtle">{fullDateLabel}</span>
              </div>

              <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-ink-muted">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-surface-muted/80 px-2.5 py-0.5 font-medium tabular-nums">
                  <CheckCircle2 className="h-3.5 w-3.5 text-accent" />
                  {completedCount}/{data.tasks.length} tasks
                </span>
                {data.habits.length > 0 ? (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-surface-muted/80 px-2.5 py-0.5 font-medium tabular-nums">
                    <Flame className="h-3.5 w-3.5 text-amber-500" />
                    {habitsDoneCount}/{data.habits.length} habits
                  </span>
                ) : null}
                {allTopDone ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-accent-soft px-2.5 py-0.5 font-medium text-accent">
                    <Sparkles className="h-3 w-3" />
                    Top {topPriorities.length} done
                  </span>
                ) : null}
              </div>
            </div>
          </div>

          {/* Prev / Today / Next navigation */}
          <div className="flex items-center gap-1 self-start rounded-xl border border-border-subtle bg-canvas/80 p-1 sm:self-center">
            <button
              type="button"
              onClick={() => navigateToDate(addDays(data.dateKey, -1))}
              aria-label="Previous day"
              className="flex h-8 w-8 items-center justify-center rounded-lg text-ink-muted transition-colors hover:bg-surface hover:text-ink"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              disabled={isToday}
              onClick={() => navigateToDate(data.todayKey)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                isToday
                  ? "bg-surface text-ink shadow-xs"
                  : "text-ink-muted hover:bg-surface hover:text-ink"
              }`}
            >
              Today
            </button>
            <button
              type="button"
              onClick={() => navigateToDate(addDays(data.dateKey, 1))}
              aria-label="Next day"
              className="flex h-8 w-8 items-center justify-center rounded-lg text-ink-muted transition-colors hover:bg-surface hover:text-ink"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Yesterday's unfinished tasks banner */}
      {isToday && data.yesterdayUnfinished.length > 0 ? (
        <section
          aria-label="Unfinished tasks from yesterday"
          className="animate-dm-fade-up rounded-2xl border border-amber-200/85 bg-gradient-to-br from-amber-50/90 to-orange-50/40 p-4 dark:border-amber-500/25 dark:from-amber-500/10 dark:to-orange-500/5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-xs font-semibold text-amber-900 dark:text-amber-200">
                {data.yesterdayUnfinished.length} unfinished{" "}
                {data.yesterdayUnfinished.length === 1 ? "task" : "tasks"} from
                yesterday
              </h2>
              <p className="mt-0.5 text-[11.5px] text-amber-800/80 dark:text-amber-300/80">
                Pull forward what still matters, or leave it in history.
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                void handleCarryForward(
                  data.yesterdayUnfinished.map((t) => t.id),
                  data.todayKey,
                  `Moved ${data.yesterdayUnfinished.length} ${
                    data.yesterdayUnfinished.length === 1 ? "task" : "tasks"
                  } to Today`,
                  data.yesterdayKey
                )
              }
              className="inline-flex items-center gap-1 rounded-xl bg-amber-500 px-3 py-1.5 text-xs font-semibold text-white shadow-xs transition-all hover:bg-amber-600 active:scale-95"
            >
              Carry all to Today
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="mt-3 space-y-1.5">
            {data.yesterdayUnfinished.map((t) => (
              <div
                key={t.id}
                className="flex items-center justify-between gap-3 rounded-xl border border-amber-200/60 bg-surface/90 px-3 py-2 text-xs dark:border-amber-500/20"
              >
                <span className="truncate font-medium text-ink">{t.title}</span>
                <button
                  type="button"
                  onClick={() =>
                    void handleCarryForward(
                      [t.id],
                      data.todayKey,
                      "Moved task to Today",
                      data.yesterdayKey
                    )
                  }
                  className="shrink-0 rounded-lg px-2 py-1 text-[11px] font-semibold text-accent transition-colors hover:bg-accent-soft"
                >
                  Move to Today
                </button>
              </div>
            ))}
          </div>
        </section>
      ) : null}

      {/* Guardrail Warning Banner */}
      {guardrailWarning ? (
        <div
          role="alert"
          className="animate-dm-scale-in rounded-2xl border border-amber-200 bg-amber-50/90 p-4 text-xs text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200"
        >
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
            <div className="flex-1 space-y-2">
              <p className="font-medium leading-relaxed">
                {guardrailWarning.message} Your day stays calmer when you cap
                must-dos at {user.dailyTaskLimit}.
              </p>
              <div className="flex flex-wrap items-center gap-2">
                {guardrailWarning.pendingAction === "add" ? (
                  <>
                    <button
                      type="button"
                      onClick={() => void handleAddTask({ forceRegular: true })}
                      className="rounded-lg bg-amber-600 px-3 py-1.5 font-medium text-white hover:bg-amber-700"
                    >
                      Add as regular task
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleAddTask({ overrideLimit: true })}
                      className="rounded-lg border border-amber-300 bg-surface px-3 py-1.5 font-medium text-amber-900 hover:bg-amber-100/60 dark:border-amber-500/40 dark:text-amber-200"
                    >
                      Pin anyway
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      const task = data.tasks.find(
                        (t) => t.id === guardrailWarning.taskId
                      );
                      if (task) void handleTogglePriority(task, true);
                    }}
                    className="rounded-lg bg-amber-600 px-3 py-1.5 font-medium text-white hover:bg-amber-700"
                  >
                    Pin anyway
                  </button>
                )}
                <Link
                  href="/settings"
                  className="px-2 py-1 font-medium text-amber-800 underline underline-offset-2 dark:text-amber-300"
                >
                  Change limit
                </Link>
                <button
                  type="button"
                  onClick={() => setGuardrailWarning(null)}
                  className="ml-auto px-2 py-1 text-amber-700 hover:text-amber-900 dark:text-amber-300"
                >
                  Dismiss
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : null}

      {/* Top 3 Priorities Section */}
      <section aria-labelledby="top-priorities-heading" className="space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-amber-100/80 text-amber-600 dark:bg-amber-500/15 dark:text-amber-400">
              <Star className="h-3.5 w-3.5" fill="currentColor" />
            </span>
            <h2
              id="top-priorities-heading"
              className="text-sm font-semibold tracking-tight text-ink"
            >
              Top {user.dailyTaskLimit} Priorities
            </h2>
          </div>

          <span
            className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold tabular-nums ${
              isOverLimit
                ? "border-amber-300 bg-amber-50 text-amber-700 dark:border-amber-500/40 dark:bg-amber-500/15 dark:text-amber-300"
                : isAtLimit
                  ? "border-accent/30 bg-accent-soft text-accent"
                  : "border-border-subtle bg-surface text-ink-subtle"
            }`}
          >
            {topPriorities.length} / {user.dailyTaskLimit}
            {isOverLimit ? " over" : ""}
          </span>
        </div>

        {topPriorities.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border-strong bg-surface/55 px-5 py-8 text-center">
            <p className="text-sm font-medium text-ink-muted">
              No top priorities chosen yet
            </p>
            <p className="mt-1 text-xs text-ink-subtle">
              Star up to {user.dailyTaskLimit} must-do tasks below to anchor
              your day.
            </p>
            {data.tasks.length === 0 &&
            data.habits.length === 0 &&
            isToday ? (
              <button
                type="button"
                onClick={() => void handleLoadStarterData()}
                className="mt-4 inline-flex items-center gap-1.5 rounded-xl border border-border-subtle bg-surface px-3.5 py-2 text-xs font-medium text-ink-muted transition-colors hover:bg-surface-muted hover:text-ink"
              >
                <Sparkles className="h-3.5 w-3.5 text-accent" />
                Load sample day to explore
              </button>
            ) : null}
          </div>
        ) : (
          <div className="space-y-2.5">
            {topPriorities.map((task, idx) => (
              <TaskRow
                key={task.id}
                task={task}
                isFirst={idx === 0}
                isLast={idx === topPriorities.length - 1}
                showMoveToTomorrow
                onToggleComplete={(t) => void handleToggleTask(t)}
                onTogglePriority={(t) => void handleTogglePriority(t)}
                onCarryForward={(t) =>
                  void handleCarryForward(
                    [t.id],
                    tomorrowKey,
                    "Moved to Tomorrow",
                    data.dateKey
                  )
                }
                onEdit={(t) => setEditingTask(t)}
                onMove={(t, dir) => void handleMoveTask(t, dir, topPriorities)}
              />
            ))}
          </div>
        )}
      </section>

      {/* Remaining Tasks + Inline Quick Add */}
      <section aria-labelledby="remaining-tasks-heading" className="space-y-3">
        <div className="flex items-center justify-between">
          <h2
            id="remaining-tasks-heading"
            className="text-sm font-semibold tracking-tight text-ink"
          >
            Remaining tasks
          </h2>
          {remainingTasks.length > 0 ? (
            <span className="text-xs text-ink-subtle tabular-nums">
              {remainingTasks.filter((t) => !t.isCompleted).length} open
            </span>
          ) : null}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void handleAddTask();
          }}
          className="dm-card rounded-2xl p-2.5 transition-colors focus-within:border-accent/60"
        >
          <div className="flex items-center gap-2 px-1">
            <Plus className="h-4 w-4 shrink-0 text-accent" />
            <input
              ref={quickInputRef}
              type="text"
              value={quickTitle}
              onChange={(e) => {
                setQuickTitle(e.target.value);
                if (quickError) setQuickError(null);
              }}
              placeholder="Add a task for this day…"
              maxLength={200}
              className="flex-1 bg-transparent py-1.5 text-sm text-ink placeholder:text-ink-subtle focus:outline-none"
            />
            <button
              type="submit"
              disabled={addingTask || !quickTitle.trim()}
              className="dm-accent-btn rounded-xl px-3.5 py-1.5 text-xs font-medium text-white disabled:opacity-40"
            >
              {addingTask ? "Adding…" : "Add"}
            </button>
          </div>

          <div className="mt-2 flex flex-wrap items-center gap-1.5 border-t border-border-subtle/70 px-1 pt-2">
            <button
              type="button"
              onClick={() => {
                setQuickIsPriority((prev) => !prev);
                setGuardrailWarning(null);
              }}
              aria-pressed={quickIsPriority}
              className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium transition-colors ${
                quickIsPriority
                  ? "border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-500/40 dark:bg-amber-500/15 dark:text-amber-300"
                  : "border-border-subtle bg-canvas text-ink-subtle hover:text-ink"
              }`}
            >
              <Star
                className="h-3 w-3"
                fill={quickIsPriority ? "currentColor" : "none"}
              />
              Priority
            </button>

            {TASK_CATEGORIES.map((cat) => {
              const meta = CATEGORY_META[cat];
              const active = quickCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setQuickCategory(cat)}
                  className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium transition-colors ${
                    active
                      ? "border-accent/40 bg-accent-soft text-accent"
                      : "border-border-subtle bg-canvas text-ink-subtle hover:text-ink"
                  }`}
                >
                  <span className={`h-1.5 w-1.5 rounded-full ${meta.dotClass}`} />
                  {meta.label}
                </button>
              );
            })}

            <label className="ml-auto inline-flex items-center gap-1 rounded-full border border-border-subtle bg-canvas px-2 py-0.5 text-[11px] text-ink-subtle">
              <Clock className="h-3 w-3" />
              <input
                type="number"
                min={1}
                max={1440}
                inputMode="numeric"
                value={quickMins}
                onChange={(e) => setQuickMins(e.target.value)}
                placeholder="min"
                aria-label="Estimated minutes"
                className="w-9 bg-transparent text-[11px] text-ink placeholder:text-ink-subtle focus:outline-none"
              />
            </label>
          </div>

          {quickError ? (
            <p className="mt-2 px-1 text-xs text-rose-600 dark:text-rose-400">
              {quickError}
            </p>
          ) : null}
        </form>

        {remainingTasks.length > 0 ? (
          <div className="space-y-2">
            {remainingTasks.map((task, idx) => (
              <TaskRow
                key={task.id}
                task={task}
                isFirst={idx === 0}
                isLast={idx === remainingTasks.length - 1}
                showMoveToTomorrow
                onToggleComplete={(t) => void handleToggleTask(t)}
                onTogglePriority={(t) => void handleTogglePriority(t)}
                onCarryForward={(t) =>
                  void handleCarryForward(
                    [t.id],
                    tomorrowKey,
                    "Moved to Tomorrow",
                    data.dateKey
                  )
                }
                onEdit={(t) => setEditingTask(t)}
                onMove={(t, dir) => void handleMoveTask(t, dir, remainingTasks)}
              />
            ))}
          </div>
        ) : (
          <p className="py-2 text-center text-xs text-ink-subtle">
            Nothing else scheduled. Enjoy the breathing room.
          </p>
        )}
      </section>

      {/* Daily Habits Check-off Strip */}
      <section aria-labelledby="daily-habits-heading" className="space-y-3">
        <div className="flex items-center justify-between">
          <h2
            id="daily-habits-heading"
            className="text-sm font-semibold tracking-tight text-ink"
          >
            Daily habits
          </h2>
          <Link
            href="/habits"
            className="text-xs font-medium text-ink-subtle transition-colors hover:text-accent"
          >
            Manage →
          </Link>
        </div>

        {data.habits.length === 0 ? (
          <div className="dm-card rounded-2xl px-4 py-5 text-center">
            <p className="text-xs text-ink-muted">
              No habits yet.{" "}
              <Link
                href="/habits"
                className="font-medium text-accent hover:underline"
              >
                Create your first daily habit
              </Link>
            </p>
          </div>
        ) : (
          <div className="grid gap-2.5 sm:grid-cols-2">
            {data.habits.map((habit) => (
              <button
                key={habit.id}
                type="button"
                onClick={() => void handleToggleHabit(habit)}
                aria-pressed={habit.completedOnDate}
                className="dm-card dm-card-interactive group flex min-h-[58px] items-center justify-between gap-3 rounded-2xl px-3.5 py-3 text-left active:scale-[0.98]"
                style={
                  habit.completedOnDate
                    ? {
                        borderColor: `${habit.color}55`,
                        backgroundImage: `linear-gradient(125deg, ${habit.color}16 0%, var(--dm-surface) 72%)`,
                      }
                    : undefined
                }
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span
                    className={`flex h-6.5 w-6.5 shrink-0 items-center justify-center rounded-full border-2 transition-all ${
                      habit.completedOnDate ? "animate-dm-pop text-white shadow-xs" : ""
                    }`}
                    style={{
                      borderColor: habit.color,
                      backgroundColor: habit.completedOnDate
                        ? habit.color
                        : "transparent",
                    }}
                  >
                    {habit.completedOnDate ? (
                      <Check className="h-3.5 w-3.5" strokeWidth={3} />
                    ) : null}
                  </span>
                  <span className="truncate text-sm font-medium text-ink">
                    {habit.title}
                  </span>
                </div>

                <span
                  className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold tabular-nums ${
                    habit.currentStreak > 0
                      ? "bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300"
                      : "bg-surface-muted text-ink-subtle"
                  }`}
                >
                  <Flame
                    className={`h-3 w-3 ${
                      habit.currentStreak >= 3 ? "animate-dm-flame" : ""
                    }`}
                  />
                  {habit.currentStreak}d
                </span>
              </button>
            ))}
          </div>
        )}
      </section>

      {/* Collapsible Evening Review Card */}
      <section
        aria-labelledby="evening-review-heading"
        className="dm-card overflow-hidden rounded-3xl"
      >
        <button
          type="button"
          onClick={() => setReviewExpanded((prev) => !prev)}
          aria-expanded={reviewExpanded}
          className="flex w-full items-center justify-between gap-3 px-5 py-4 text-left transition-colors hover:bg-surface-muted/45"
        >
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-slate-800 to-slate-700 text-amber-200 shadow-xs dark:from-indigo-500/20 dark:to-emerald-500/20 dark:text-amber-300">
              <MoonStar className="h-4 w-4" />
            </span>
            <div>
              <h2
                id="evening-review-heading"
                className="text-sm font-semibold tracking-tight text-ink"
              >
                Evening Review
              </h2>
              <p className="text-xs text-ink-subtle">
                {data.review
                  ? `Saved ${formatTimestampTime(data.review.createdAt, data.timezone)}`
                  : "60-second reflection to close out the day"}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            {data.review ? (
              <span
                className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${
                  MOOD_META[data.review.mood].colorClass
                }`}
              >
                <span>{MOOD_META[data.review.mood].emoji}</span>
                {MOOD_META[data.review.mood].label}
              </span>
            ) : null}
            <ChevronDown
              className={`h-4 w-4 text-ink-subtle transition-transform ${
                reviewExpanded ? "rotate-180" : ""
              }`}
            />
          </div>
        </button>

        {reviewExpanded ? (
          <form
            onSubmit={(e) => void handleSaveReview(e)}
            className="space-y-4 border-t border-border-subtle px-5 py-4"
          >
            <div>
              <span className="mb-2 block text-xs font-medium text-ink-muted">
                How did today feel?
              </span>
              <div className="grid grid-cols-5 gap-1.5 sm:gap-2">
                {REVIEW_MOODS.map((m) => {
                  const meta = MOOD_META[m];
                  const active = mood === m;
                  return (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setMood(m)}
                      aria-pressed={active}
                      className={`flex min-h-[58px] flex-col items-center justify-center gap-0.5 rounded-2xl border px-1 py-2 text-xs font-medium transition-all active:scale-95 ${
                        active
                          ? meta.colorClass + " scale-[1.03] shadow-xs ring-1 ring-current/25"
                          : "border-border-subtle bg-canvas text-ink-muted hover:bg-surface-muted hover:text-ink"
                      }`}
                    >
                      <span className="text-lg leading-none">{meta.emoji}</span>
                      <span className="text-[11px]">{meta.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid gap-3.5 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="review-wins"
                  className="mb-1.5 block text-xs font-medium text-ink-muted"
                >
                  Wins
                </label>
                <textarea
                  id="review-wins"
                  rows={2}
                  value={wins}
                  onChange={(e) => setWins(e.target.value)}
                  maxLength={2000}
                  placeholder="What went well today?"
                  className="w-full resize-none rounded-xl border border-border-subtle bg-canvas px-3 py-2 text-sm leading-relaxed text-ink placeholder:text-ink-subtle focus:border-accent focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="review-blockers"
                  className="mb-1.5 block text-xs font-medium text-ink-muted"
                >
                  Blockers
                </label>
                <textarea
                  id="review-blockers"
                  rows={2}
                  value={blockers}
                  onChange={(e) => setBlockers(e.target.value)}
                  maxLength={2000}
                  placeholder="What slowed you down?"
                  className="w-full resize-none rounded-xl border border-border-subtle bg-canvas px-3 py-2 text-sm leading-relaxed text-ink placeholder:text-ink-subtle focus:border-accent focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="review-tomorrow"
                className="mb-1.5 block text-xs font-medium text-ink-muted"
              >
                Note for tomorrow
              </label>
              <textarea
                id="review-tomorrow"
                rows={2}
                value={tomorrowNote}
                onChange={(e) => setTomorrowNote(e.target.value)}
                maxLength={2000}
                placeholder="One clear intention to wake up to…"
                className="w-full resize-none rounded-xl border border-border-subtle bg-canvas px-3 py-2 text-sm leading-relaxed text-ink placeholder:text-ink-subtle focus:border-accent focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              {unfinishedTasks.length > 0 ? (
                <button
                  type="button"
                  onClick={() =>
                    void handleCarryForward(
                      unfinishedTasks.map((t) => t.id),
                      tomorrowKey,
                      `Carried ${unfinishedTasks.length} unfinished ${
                        unfinishedTasks.length === 1 ? "task" : "tasks"
                      } to tomorrow`,
                      data.dateKey
                    )
                  }
                  className="inline-flex items-center gap-1.5 rounded-xl border border-border-subtle bg-canvas px-3 py-2 text-xs font-medium text-ink-muted transition-colors hover:bg-surface-muted hover:text-ink"
                >
                  Carry {unfinishedTasks.length} unfinished to tomorrow
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              ) : (
                <span className="text-xs font-medium text-accent">
                  All tasks checked off for this day ✨
                </span>
              )}

              <button
                type="submit"
                disabled={savingReview}
                className="dm-accent-btn inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-medium text-white disabled:opacity-50"
              >
                {savingReview ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : null}
                {data.review ? "Update review" : "Save evening review"}
              </button>
            </div>
          </form>
        ) : null}
      </section>

      <TaskEditModal
        task={editingTask}
        todayKey={data.todayKey}
        dailyTaskLimit={user.dailyTaskLimit}
        currentTopCount={topPriorities.length}
        onClose={() => setEditingTask(null)}
        onSave={handleSaveEdit}
        onDelete={handleDeleteTask}
      />
    </div>
  );
}
