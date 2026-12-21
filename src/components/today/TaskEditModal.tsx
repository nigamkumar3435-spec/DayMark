"use client";

import { useEffect, useRef, useState } from "react";
import { Calendar, Clock, Star, Trash2, X, AlertTriangle } from "lucide-react";
import { addDays } from "@/lib/dates";
import {
  CATEGORY_META,
  TASK_CATEGORIES,
  type TaskCategory,
  type TaskRecord,
} from "@/lib/types";

export function TaskEditModal({
  task,
  todayKey,
  dailyTaskLimit,
  currentTopCount,
  onClose,
  onSave,
  onDelete,
}: {
  task: TaskRecord | null;
  todayKey: string;
  dailyTaskLimit: number;
  currentTopCount: number;
  onClose: () => void;
  onSave: (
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
  ) => Promise<{ ok: boolean; code?: string; error?: string }>;
  onDelete: (taskId: string) => Promise<void>;
}) {
  const [title, setTitle] = useState("");
  const [notes, setNotes] = useState("");
  const [scheduledDate, setScheduledDate] = useState(todayKey);
  const [category, setCategory] = useState<TaskCategory>("work");
  const [estimatedMins, setEstimatedMins] = useState("");
  const [isTopPriority, setIsTopPriority] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [limitPrompt, setLimitPrompt] = useState<string | null>(null);
  const titleRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!task) return;
    setTitle(task.title);
    setNotes(task.notes);
    setScheduledDate(task.scheduledDate);
    setCategory(task.category);
    setEstimatedMins(task.estimatedMins ? String(task.estimatedMins) : "");
    setIsTopPriority(task.isTopPriority);
    setError(null);
    setLimitPrompt(null);
    requestAnimationFrame(() => titleRef.current?.focus());
  }, [task]);

  useEffect(() => {
    if (!task) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [task, onClose]);

  if (!task) return null;

  async function submit(allowOverLimit = false) {
    if (!task) return;
    const cleanTitle = title.trim();
    if (!cleanTitle) {
      setError("Title cannot be empty.");
      titleRef.current?.focus();
      return;
    }
    const mins = estimatedMins.trim()
      ? Number.parseInt(estimatedMins.trim(), 10)
      : null;
    if (
      mins !== null &&
      (!Number.isFinite(mins) || mins < 1 || mins > 1440)
    ) {
      setError("Estimated minutes must be between 1 and 1440.");
      return;
    }

    setSaving(true);
    setError(null);
    const result = await onSave(task.id, {
      title: cleanTitle,
      notes,
      scheduledDate,
      category,
      estimatedMins: mins,
      isTopPriority,
      allowOverLimit,
    });
    setSaving(false);

    if (!result.ok) {
      if (result.code === "TOP_PRIORITY_LIMIT") {
        setLimitPrompt(
          result.error ??
            `You already have ${currentTopCount} top priorities (limit: ${dailyTaskLimit}).`
        );
        return;
      }
      setError(result.error ?? "Could not save task.");
      return;
    }
    onClose();
  }

  async function handleDelete() {
    if (!task) return;
    setDeleting(true);
    await onDelete(task.id);
    setDeleting(false);
    onClose();
  }

  const tomorrowKey = addDays(todayKey, 1);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 px-4 backdrop-blur-[2px] dark:bg-black/60"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="edit-task-heading"
        className="animate-dm-scale-in w-full max-w-lg rounded-2xl border border-border-subtle bg-surface shadow-2xl shadow-black/15 dark:shadow-black/50"
      >
        <div className="flex items-center justify-between border-b border-border-subtle px-5 py-3.5">
          <h2
            id="edit-task-heading"
            className="text-sm font-semibold tracking-tight text-ink"
          >
            Edit task
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg p-1.5 text-ink-subtle transition-colors hover:bg-surface-muted hover:text-ink"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void submit(false);
          }}
          className="space-y-4 p-5"
        >
          <div>
            <label htmlFor="edit-task-title" className="sr-only">
              Task title
            </label>
            <input
              id="edit-task-title"
              ref={titleRef}
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={200}
              className="w-full rounded-xl border border-border-subtle bg-canvas px-3.5 py-2.5 text-sm font-medium text-ink focus:border-accent focus:outline-none"
              placeholder="Task title"
            />
          </div>

          <div>
            <label
              htmlFor="edit-task-notes"
              className="mb-1.5 block text-xs font-medium text-ink-muted"
            >
              Notes
            </label>
            <textarea
              id="edit-task-notes"
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              maxLength={4000}
              placeholder="Context, links, or next step…"
              className="w-full resize-none rounded-xl border border-border-subtle bg-canvas px-3.5 py-2.5 text-sm leading-relaxed text-ink placeholder:text-ink-subtle focus:border-accent focus:outline-none"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="edit-task-date"
                className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-ink-muted"
              >
                <Calendar className="h-3.5 w-3.5" />
                Scheduled date
              </label>
              <input
                id="edit-task-date"
                type="date"
                value={scheduledDate}
                onChange={(e) => {
                  setScheduledDate(e.target.value);
                  setLimitPrompt(null);
                }}
                className="w-full rounded-xl border border-border-subtle bg-canvas px-3 py-2 text-xs font-medium text-ink focus:border-accent focus:outline-none"
              />
              <div className="mt-1.5 flex gap-1.5">
                <button
                  type="button"
                  onClick={() => setScheduledDate(todayKey)}
                  className="rounded-md bg-surface-muted px-2 py-0.5 text-[11px] font-medium text-ink-muted hover:text-ink"
                >
                  Today
                </button>
                <button
                  type="button"
                  onClick={() => setScheduledDate(tomorrowKey)}
                  className="rounded-md bg-surface-muted px-2 py-0.5 text-[11px] font-medium text-ink-muted hover:text-ink"
                >
                  Tomorrow
                </button>
              </div>
            </div>

            <div>
              <label
                htmlFor="edit-task-mins"
                className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-ink-muted"
              >
                <Clock className="h-3.5 w-3.5" />
                Estimated minutes
              </label>
              <input
                id="edit-task-mins"
                type="number"
                min={1}
                max={1440}
                inputMode="numeric"
                value={estimatedMins}
                onChange={(e) => setEstimatedMins(e.target.value)}
                placeholder="Optional (e.g. 30)"
                className="w-full rounded-xl border border-border-subtle bg-canvas px-3 py-2 text-xs font-medium text-ink placeholder:text-ink-subtle focus:border-accent focus:outline-none"
              />
            </div>
          </div>

          <div className="space-y-2">
            <span className="block text-xs font-medium text-ink-muted">
              Category
            </span>
            <div className="flex flex-wrap gap-1.5">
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
                        : "border-border-subtle bg-surface text-ink-muted hover:text-ink"
                    }`}
                  >
                    <span className={`h-1.5 w-1.5 rounded-full ${meta.dotClass}`} />
                    {meta.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center justify-between rounded-xl border border-border-subtle bg-canvas px-3.5 py-2.5">
            <div className="flex items-center gap-2">
              <Star
                className={`h-4 w-4 ${
                  isTopPriority ? "text-amber-500" : "text-ink-subtle"
                }`}
                fill={isTopPriority ? "currentColor" : "none"}
              />
              <div>
                <p className="text-xs font-medium text-ink">Top Priority</p>
                <p className="text-[11px] text-ink-subtle">
                  Highlight at the top of your day (cap: {dailyTaskLimit})
                </p>
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={isTopPriority}
              onClick={() => {
                setIsTopPriority((prev) => !prev);
                setLimitPrompt(null);
              }}
              className={`relative h-6 w-11 rounded-full transition-colors ${
                isTopPriority ? "bg-amber-500" : "bg-border-strong"
              }`}
            >
              <span
                className={`block h-5 w-5 rounded-full bg-white shadow-xs transition-transform ${
                  isTopPriority ? "translate-x-5.5" : "translate-x-0.5"
                }`}
              />
            </button>
          </div>

          {limitPrompt ? (
            <div className="rounded-xl border border-amber-200 bg-amber-50/80 p-3 text-xs text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
              <div className="flex items-start gap-2">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                <div className="space-y-2">
                  <p>{limitPrompt}</p>
                  <button
                    type="button"
                    onClick={() => void submit(true)}
                    disabled={saving}
                    className="rounded-lg border border-amber-300 bg-surface px-2.5 py-1 text-xs font-medium text-amber-800 hover:bg-amber-100/60 dark:border-amber-500/40 dark:text-amber-200"
                  >
                    Pin anyway
                  </button>
                </div>
              </div>
            </div>
          ) : null}

          {error ? (
            <p className="text-xs font-medium text-rose-600 dark:text-rose-400">
              {error}
            </p>
          ) : null}

          <div className="flex items-center justify-between border-t border-border-subtle pt-4">
            <button
              type="button"
              onClick={() => void handleDelete()}
              disabled={deleting || saving}
              className="flex items-center gap-1.5 rounded-lg px-2.5 py-2 text-xs font-medium text-rose-600 transition-colors hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-500/10"
            >
              <Trash2 className="h-3.5 w-3.5" />
              {deleting ? "Deleting…" : "Delete"}
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg px-3.5 py-2 text-xs font-medium text-ink-muted hover:bg-surface-muted hover:text-ink"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-lg bg-accent px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-accent-hover disabled:opacity-50"
              >
                {saving ? "Saving…" : "Save changes"}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
