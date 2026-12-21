"use client";

import { useEffect, useRef, useState } from "react";
import {
  CheckSquare,
  Inbox,
  Star,
  X,
  Clock,
  Link2,
  Lightbulb,
  StickyNote,
  AlertTriangle,
  WifiOff,
} from "lucide-react";
import { addDays } from "@/lib/dates";
import { emitDataChanged } from "@/lib/events";
import {
  getTodayCache,
  putInboxCacheItem,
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
  INBOX_ITEM_TYPES,
  TASK_CATEGORIES,
  type InboxItemRecord,
  type InboxItemType,
  type TaskCategory,
  type TaskRecord,
} from "@/lib/types";
import { detectInboxType } from "@/lib/urls";
import { useOffline } from "./OfflineProvider";
import { useToast } from "./ToastProvider";
import { useCurrentUser } from "./UserContext";

interface LimitWarning {
  message: string;
  limit: number;
  currentCount: number;
}

export function QuickCaptureModal({
  open,
  defaultTab,
  onClose,
}: {
  open: boolean;
  defaultTab: "task" | "inbox";
  onClose: () => void;
}) {
  const { todayKey, user, inboxCount, setInboxCount } = useCurrentUser();
  const { isOnline } = useOffline();
  const { toast } = useToast();

  const [tab, setTab] = useState<"task" | "inbox">(defaultTab);
  const [title, setTitle] = useState("");
  const [scheduledDate, setScheduledDate] = useState(todayKey);
  const [category, setCategory] = useState<TaskCategory>("work");
  const [isTopPriority, setIsTopPriority] = useState(false);
  const [estimatedMins, setEstimatedMins] = useState("");
  const [inboxContent, setInboxContent] = useState("");
  const [inboxType, setInboxType] = useState<InboxItemType>("note");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [limitWarning, setLimitWarning] = useState<LimitWarning | null>(null);

  const taskInputRef = useRef<HTMLInputElement>(null);
  const inboxInputRef = useRef<HTMLTextAreaElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (open) {
      previousFocusRef.current = document.activeElement as HTMLElement | null;
      setTab(defaultTab);
      setScheduledDate(todayKey);
      setError(null);
      setLimitWarning(null);
      requestAnimationFrame(() => {
        if (defaultTab === "inbox") {
          inboxInputRef.current?.focus();
        } else {
          taskInputRef.current?.focus();
        }
      });
    } else if (previousFocusRef.current) {
      previousFocusRef.current.focus();
      previousFocusRef.current = null;
    }
  }, [open, defaultTab, todayKey]);

  useEffect(() => {
    if (!open) return;
    requestAnimationFrame(() => {
      if (tab === "inbox") inboxInputRef.current?.focus();
      else taskInputRef.current?.focus();
    });
  }, [tab, open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      } else if ((e.metaKey || e.ctrlKey) && e.key === "1") {
        e.preventDefault();
        setTab("task");
      } else if ((e.metaKey || e.ctrlKey) && e.key === "2") {
        e.preventDefault();
        setTab("inbox");
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const tomorrowKey = addDays(todayKey, 1);

  async function saveTaskOffline(payload: {
    title: string;
    scheduledDate: string;
    category: TaskCategory;
    isTopPriority: boolean;
    estimatedMins: number | null;
    allowOverLimit: boolean;
  }) {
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
      sortOrder: 999,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    const cached = await getTodayCache(payload.scheduledDate);
    if (cached) {
      await saveTodayCache({
        ...cached,
        tasks: [...cached.tasks, optimisticTask],
      });
    }

    await queueOfflineMutation({
      entity: "task",
      method: "POST",
      url: "/api/tasks",
      body: payload,
      tempId,
    });

    setTitle("");
    setEstimatedMins("");
    setIsTopPriority(false);
    setLimitWarning(null);
    emitDataChanged("tasks");
    toast({
      message: "Saved offline · will sync when back online",
      variant: "success",
    });
    onClose();
  }

  async function submitTask(options?: {
    overrideLimit?: boolean;
    forceRegular?: boolean;
  }) {
    const cleanTitle = title.trim();
    if (!cleanTitle) {
      setError("Enter a task title first.");
      taskInputRef.current?.focus();
      return;
    }

    const minsValue = estimatedMins.trim()
      ? Number.parseInt(estimatedMins.trim(), 10)
      : null;
    if (
      minsValue !== null &&
      (!Number.isFinite(minsValue) || minsValue < 1 || minsValue > 1440)
    ) {
      setError("Estimate must be between 1 and 1440 minutes.");
      return;
    }

    setSubmitting(true);
    setError(null);

    const payload = {
      title: cleanTitle,
      scheduledDate,
      category,
      isTopPriority: options?.forceRegular ? false : isTopPriority,
      estimatedMins: minsValue,
      allowOverLimit: Boolean(options?.overrideLimit),
    };

    if (!isBrowserOnline()) {
      await saveTaskOffline(payload);
      setSubmitting(false);
      return;
    }

    try {
      const res = await fetch("/api/tasks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as {
        error?: string;
        code?: string;
        limit?: number;
        currentCount?: number;
      };

      if (res.status === 409 && data.code === "TOP_PRIORITY_LIMIT") {
        setLimitWarning({
          message:
            data.error ??
            `You already have ${user.dailyTaskLimit} top priorities.`,
          limit: data.limit ?? user.dailyTaskLimit,
          currentCount: data.currentCount ?? user.dailyTaskLimit,
        });
        return;
      }

      if (!res.ok) {
        setError(data.error ?? "Could not save task.");
        return;
      }

      setTitle("");
      setEstimatedMins("");
      setIsTopPriority(false);
      setLimitWarning(null);
      emitDataChanged("tasks");
      toast({
        message:
          scheduledDate === todayKey
            ? payload.isTopPriority
              ? "Added to Today's Top Priorities"
              : "Added to Today"
            : scheduledDate === tomorrowKey
              ? "Scheduled for Tomorrow"
              : `Scheduled for ${scheduledDate}`,
        variant: "success",
      });
      onClose();
    } catch (err) {
      if (isLikelyNetworkError(err)) {
        await saveTaskOffline(payload);
      } else {
        setError("Could not save task.");
      }
    } finally {
      setSubmitting(false);
    }
  }

  async function saveInboxOffline(cleanContent: string, type: InboxItemType) {
    const tempId = makeTempId();
    const optimisticItem: InboxItemRecord = {
      id: tempId,
      userId: user.id,
      content: cleanContent,
      type,
      isArchived: false,
      createdAt: new Date().toISOString(),
    };
    await putInboxCacheItem(optimisticItem);
    await queueOfflineMutation({
      entity: "inbox",
      method: "POST",
      url: "/api/inbox",
      body: { content: cleanContent, type },
      tempId,
    });
    setInboxCount(inboxCount + 1);
    setInboxContent("");
    setInboxType("note");
    emitDataChanged("inbox");
    toast({
      message: "Saved offline to Inbox",
      variant: "success",
    });
    onClose();
  }

  async function submitInbox() {
    const cleanContent = inboxContent.trim();
    if (!cleanContent) {
      setError("Write a note, link, or idea first.");
      inboxInputRef.current?.focus();
      return;
    }

    setSubmitting(true);
    setError(null);

    if (!isBrowserOnline()) {
      await saveInboxOffline(cleanContent, inboxType);
      setSubmitting(false);
      return;
    }

    try {
      const res = await fetch("/api/inbox", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          content: cleanContent,
          type: inboxType,
        }),
      });
      const data = (await res.json()) as {
        error?: string;
        activeCount?: number;
      };
      if (!res.ok) {
        setError(data.error ?? "Could not capture item.");
        return;
      }

      if (typeof data.activeCount === "number") {
        setInboxCount(data.activeCount);
      }
      setInboxContent("");
      setInboxType("note");
      emitDataChanged("inbox");
      toast({ message: "Captured to Inbox", variant: "success" });
      onClose();
    } catch (err) {
      if (isLikelyNetworkError(err)) {
        await saveInboxOffline(cleanContent, inboxType);
      } else {
        setError("Could not capture item.");
      }
    } finally {
      setSubmitting(false);
    }
  }

  const inboxTypeIcons: Record<InboxItemType, typeof StickyNote> = {
    note: StickyNote,
    link: Link2,
    idea: Lightbulb,
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/40 px-4 pt-[11vh] backdrop-blur-[3px] dark:bg-black/65"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="quick-capture-title"
        className="animate-dm-scale-in dm-card w-full max-w-lg overflow-hidden rounded-2xl shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-border-subtle px-4 py-3">
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1 rounded-xl bg-surface-muted p-1">
              <button
                type="button"
                onClick={() => {
                  setTab("task");
                  setError(null);
                  setLimitWarning(null);
                }}
                className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                  tab === "task"
                    ? "bg-surface text-ink shadow-xs"
                    : "text-ink-muted hover:text-ink"
                }`}
              >
                <CheckSquare className="h-3.5 w-3.5" />
                Task
              </button>
              <button
                type="button"
                onClick={() => {
                  setTab("inbox");
                  setError(null);
                  setLimitWarning(null);
                }}
                className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                  tab === "inbox"
                    ? "bg-surface text-ink shadow-xs"
                    : "text-ink-muted hover:text-ink"
                }`}
              >
                <Inbox className="h-3.5 w-3.5" />
                Inbox
              </button>
            </div>

            {!isOnline ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[10.5px] font-medium text-amber-800 dark:bg-amber-500/15 dark:text-amber-300">
                <WifiOff className="h-3 w-3" />
                Offline queue
              </span>
            ) : null}
          </div>

          <span id="quick-capture-title" className="sr-only">
            Quick Capture
          </span>

          <div className="flex items-center gap-2">
            <kbd className="hidden rounded border border-border-subtle bg-surface-muted px-1.5 py-0.5 text-[10px] font-medium text-ink-subtle sm:inline-block">
              ESC
            </kbd>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close quick capture"
              className="rounded-lg p-1.5 text-ink-subtle transition-colors hover:bg-surface-muted hover:text-ink"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {tab === "task" ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void submitTask();
            }}
            className="p-4"
          >
            <input
              ref={taskInputRef}
              type="text"
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                if (error) setError(null);
              }}
              placeholder="What needs to get done?"
              maxLength={200}
              className="w-full bg-transparent text-base font-medium text-ink placeholder:text-ink-subtle focus:outline-none"
            />

            <div className="mt-4 flex flex-wrap items-center gap-2">
              <div className="flex items-center rounded-xl border border-border-subtle bg-surface-muted/60 p-0.5">
                <button
                  type="button"
                  onClick={() => {
                    setScheduledDate(todayKey);
                    setLimitWarning(null);
                  }}
                  className={`rounded-lg px-2.5 py-1 text-xs font-medium transition-colors ${
                    scheduledDate === todayKey
                      ? "bg-surface text-ink shadow-xs"
                      : "text-ink-muted hover:text-ink"
                  }`}
                >
                  Today
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setScheduledDate(tomorrowKey);
                    setLimitWarning(null);
                  }}
                  className={`rounded-lg px-2.5 py-1 text-xs font-medium transition-colors ${
                    scheduledDate === tomorrowKey
                      ? "bg-surface text-ink shadow-xs"
                      : "text-ink-muted hover:text-ink"
                  }`}
                >
                  Tomorrow
                </button>
              </div>

              <button
                type="button"
                onClick={() => {
                  setIsTopPriority((prev) => !prev);
                  setLimitWarning(null);
                }}
                aria-pressed={isTopPriority}
                className={`flex items-center gap-1 rounded-xl border px-2.5 py-1 text-xs font-medium transition-colors ${
                  isTopPriority
                    ? "border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-500/40 dark:bg-amber-500/15 dark:text-amber-300"
                    : "border-border-subtle bg-surface text-ink-muted hover:text-ink"
                }`}
              >
                <Star
                  className="h-3.5 w-3.5"
                  fill={isTopPriority ? "currentColor" : "none"}
                />
                Top priority
              </button>

              <div className="flex items-center gap-1 rounded-xl border border-border-subtle bg-surface px-2.5 py-1 text-xs text-ink-muted">
                <Clock className="h-3.5 w-3.5 text-ink-subtle" />
                <input
                  type="number"
                  min={1}
                  max={1440}
                  inputMode="numeric"
                  value={estimatedMins}
                  onChange={(e) => setEstimatedMins(e.target.value)}
                  placeholder="min"
                  aria-label="Estimated minutes"
                  className="w-11 bg-transparent text-xs text-ink placeholder:text-ink-subtle focus:outline-none"
                />
              </div>
            </div>

            <div className="mt-3 flex flex-wrap gap-1.5">
              {TASK_CATEGORIES.map((cat) => {
                const meta = CATEGORY_META[cat];
                const active = category === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategory(cat)}
                    className={`flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors ${
                      active
                        ? "border-accent/40 bg-accent-soft text-accent"
                        : "border-border-subtle bg-surface text-ink-muted hover:bg-surface-muted hover:text-ink"
                    }`}
                  >
                    <span className={`h-1.5 w-1.5 rounded-full ${meta.dotClass}`} />
                    {meta.label}
                  </button>
                );
              })}
            </div>

            {limitWarning ? (
              <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50/80 p-3 text-xs text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
                <div className="flex items-start gap-2">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
                  <div className="space-y-2">
                    <p className="leading-relaxed">
                      {limitWarning.message} Focus stays sharpest when you cap
                      must-dos.
                    </p>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={submitting}
                        onClick={() => void submitTask({ forceRegular: true })}
                        className="rounded-lg bg-amber-600 px-2.5 py-1.5 font-medium text-white transition-colors hover:bg-amber-700 disabled:opacity-50"
                      >
                        Add as regular task
                      </button>
                      <button
                        type="button"
                        disabled={submitting}
                        onClick={() => void submitTask({ overrideLimit: true })}
                        className="rounded-lg border border-amber-300 bg-transparent px-2.5 py-1.5 font-medium text-amber-800 transition-colors hover:bg-amber-100/70 disabled:opacity-50 dark:border-amber-500/40 dark:text-amber-200 dark:hover:bg-amber-500/20"
                      >
                        Pin anyway
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ) : null}

            {error ? (
              <p className="mt-3 text-xs font-medium text-rose-600 dark:text-rose-400">
                {error}
              </p>
            ) : null}

            <div className="mt-4 flex items-center justify-between border-t border-border-subtle pt-3">
              <span className="text-[11px] text-ink-subtle">
                Switch tabs with Ctrl/⌘ 1 or 2
              </span>
              <button
                type="submit"
                disabled={submitting}
                className="dm-accent-btn rounded-xl px-4 py-2 text-xs font-medium text-white disabled:opacity-50"
              >
                {submitting ? "Adding…" : isOnline ? "Add task" : "Save offline"}
              </button>
            </div>
          </form>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void submitInbox();
            }}
            className="p-4"
          >
            <textarea
              ref={inboxInputRef}
              value={inboxContent}
              onChange={(e) => {
                const nextVal = e.target.value;
                setInboxContent(nextVal);
                if (error) setError(null);
                const detected = detectInboxType(nextVal);
                if (detected === "link") {
                  setInboxType("link");
                }
              }}
              onKeyDown={(e) => {
                if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
                  e.preventDefault();
                  void submitInbox();
                }
              }}
              rows={3}
              maxLength={2000}
              placeholder="Dump a quick thought, URL, or idea…"
              className="w-full resize-none bg-transparent text-sm leading-relaxed text-ink placeholder:text-ink-subtle focus:outline-none"
            />

            <div className="mt-3 flex flex-wrap gap-1.5">
              {INBOX_ITEM_TYPES.map((t) => {
                const Icon = inboxTypeIcons[t];
                const active = inboxType === t;
                return (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setInboxType(t)}
                    className={`flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium capitalize transition-colors ${
                      active
                        ? "border-accent/40 bg-accent-soft text-accent"
                        : "border-border-subtle bg-surface text-ink-muted hover:bg-surface-muted hover:text-ink"
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    {t}
                  </button>
                );
              })}
            </div>

            {error ? (
              <p className="mt-3 text-xs font-medium text-rose-600 dark:text-rose-400">
                {error}
              </p>
            ) : null}

            <div className="mt-4 flex items-center justify-between border-t border-border-subtle pt-3">
              <span className="text-[11px] text-ink-subtle">
                Press Ctrl/⌘ + Enter to save
              </span>
              <button
                type="submit"
                disabled={submitting}
                className="dm-accent-btn rounded-xl px-4 py-2 text-xs font-medium text-white disabled:opacity-50"
              >
                {submitting
                  ? "Saving…"
                  : isOnline
                    ? "Save to inbox"
                    : "Save offline"}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
