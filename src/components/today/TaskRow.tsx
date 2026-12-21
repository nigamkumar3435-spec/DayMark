"use client";

import { useState } from "react";
import {
  ArrowRight,
  ArrowUp,
  ArrowDown,
  Check,
  Clock,
  Pencil,
  Star,
} from "lucide-react";
import { isTempId } from "@/lib/offline/sync";
import { CATEGORY_META, type TaskRecord } from "@/lib/types";

export function TaskRow({
  task,
  isFirst,
  isLast,
  showMoveToTomorrow,
  onToggleComplete,
  onTogglePriority,
  onCarryForward,
  onEdit,
  onMove,
}: {
  task: TaskRecord;
  isFirst: boolean;
  isLast: boolean;
  showMoveToTomorrow: boolean;
  onToggleComplete: (task: TaskRecord) => void;
  onTogglePriority: (task: TaskRecord) => void;
  onCarryForward: (task: TaskRecord) => void;
  onEdit: (task: TaskRecord) => void;
  onMove: (task: TaskRecord, direction: "up" | "down") => void;
}) {
  const catMeta = CATEGORY_META[task.category];
  const [burstKey, setBurstKey] = useState(0);
  const isOfflinePending = isTempId(task.id);

  function handleCheck() {
    if (!task.isCompleted) {
      setBurstKey((k) => k + 1);
    }
    onToggleComplete(task);
  }

  return (
    <div
      className={`group relative flex items-start gap-2.5 overflow-hidden rounded-2xl px-3.5 py-3 transition-all ${
        task.isTopPriority && !task.isCompleted
          ? "dm-card dm-card-interactive bg-gradient-to-br from-amber-50/55 via-surface to-surface dark:from-amber-500/[0.07] dark:via-surface dark:to-surface"
          : task.isCompleted
            ? "border border-transparent bg-surface-muted/55"
            : "dm-card dm-card-interactive"
      }`}
    >
      {/* Subtle amber focus rail on active Top Priorities */}
      {task.isTopPriority && !task.isCompleted ? (
        <span
          aria-hidden="true"
          className="absolute inset-y-2.5 left-0 w-[3px] rounded-r-full bg-gradient-to-b from-amber-400 to-emerald-500"
        />
      ) : null}

      {/* Large tap target check button with burst ripple */}
      <button
        type="button"
        onClick={handleCheck}
        aria-label={
          task.isCompleted
            ? `Mark "${task.title}" incomplete`
            : `Mark "${task.title}" complete`
        }
        aria-pressed={task.isCompleted}
        className="relative -my-1 -ml-1 flex h-10 w-10 shrink-0 items-center justify-center rounded-full transition-colors hover:bg-surface-muted/70 active:scale-90 sm:h-9 sm:w-9"
      >
        {burstKey > 0 && task.isCompleted ? (
          <span
            key={burstKey}
            aria-hidden="true"
            className="animate-dm-ring-burst pointer-events-none absolute inset-1.5 rounded-full border-2 border-accent"
          />
        ) : null}
        <span
          className={`flex h-[22px] w-[22px] items-center justify-center rounded-full border-[1.8px] transition-all sm:h-5 sm:w-5 ${
            task.isCompleted
              ? "animate-dm-pop border-accent bg-gradient-to-br from-emerald-500 to-teal-500 text-white shadow-xs"
              : task.isTopPriority
                ? "border-accent/65 bg-surface group-hover:border-accent"
                : "border-border-strong bg-surface group-hover:border-accent/70"
          }`}
        >
          {task.isCompleted ? <Check className="h-3 w-3" strokeWidth={3} /> : null}
        </span>
      </button>

      {/* Main content */}
      <div className="min-w-0 flex-1 pt-0.5">
        <button
          type="button"
          onClick={() => onEdit(task)}
          className="block w-full text-left focus-visible:rounded"
        >
          <p
            className={`text-[14.5px] leading-snug transition-colors sm:text-sm ${
              task.isCompleted
                ? "text-ink-subtle line-through decoration-ink-subtle/60"
                : task.isTopPriority
                  ? "font-medium text-ink"
                  : "text-ink"
            }`}
          >
            {task.title}
          </p>
          {task.notes && !task.isCompleted ? (
            <p className="mt-1 line-clamp-1 text-xs leading-relaxed text-ink-subtle">
              {task.notes}
            </p>
          ) : null}
        </button>

        <div className="mt-1.5 flex flex-wrap items-center gap-2">
          <span
            className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10.5px] font-medium ${catMeta.badgeClass}`}
          >
            <span className={`h-1.5 w-1.5 rounded-full ${catMeta.dotClass}`} />
            {catMeta.label}
          </span>
          {task.estimatedMins ? (
            <span className="inline-flex items-center gap-1 text-[11px] text-ink-subtle tabular-nums">
              <Clock className="h-3 w-3" />
              {task.estimatedMins}m
            </span>
          ) : null}
          {isOfflinePending ? (
            <span className="inline-flex items-center rounded-full bg-amber-100/80 px-2 py-0.5 text-[10px] font-medium text-amber-800 dark:bg-amber-500/15 dark:text-amber-300">
              Pending sync
            </span>
          ) : null}
        </div>
      </div>

      {/* Quick actions */}
      <div className="flex shrink-0 items-center gap-0.5 pt-0.5 opacity-90 transition-opacity sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100">
        {!isFirst || !isLast ? (
          <div className="hidden items-center sm:flex">
            <button
              type="button"
              disabled={isFirst}
              onClick={() => onMove(task, "up")}
              aria-label={`Move "${task.title}" up`}
              className="flex h-7 w-7 items-center justify-center rounded-lg text-ink-subtle transition-colors hover:bg-surface-muted hover:text-ink disabled:opacity-30"
            >
              <ArrowUp className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              disabled={isLast}
              onClick={() => onMove(task, "down")}
              aria-label={`Move "${task.title}" down`}
              className="flex h-7 w-7 items-center justify-center rounded-lg text-ink-subtle transition-colors hover:bg-surface-muted hover:text-ink disabled:opacity-30"
            >
              <ArrowDown className="h-3.5 w-3.5" />
            </button>
          </div>
        ) : null}

        <button
          type="button"
          onClick={() => onTogglePriority(task)}
          aria-label={
            task.isTopPriority
              ? `Remove "${task.title}" from top priorities`
              : `Promote "${task.title}" to top priority`
          }
          title={
            task.isTopPriority ? "Remove top priority" : "Make top priority"
          }
          className={`flex h-8 w-8 items-center justify-center rounded-lg transition-colors sm:h-7 sm:w-7 ${
            task.isTopPriority
              ? "text-amber-500 hover:bg-amber-50 dark:hover:bg-amber-500/10"
              : "text-ink-subtle hover:bg-surface-muted hover:text-amber-500"
          }`}
        >
          <Star
            className="h-3.5 w-3.5"
            fill={task.isTopPriority ? "currentColor" : "none"}
          />
        </button>

        {showMoveToTomorrow && !task.isCompleted ? (
          <button
            type="button"
            onClick={() => onCarryForward(task)}
            aria-label={`Move "${task.title}" to tomorrow`}
            title="Move to tomorrow"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-ink-subtle transition-colors hover:bg-surface-muted hover:text-ink sm:h-7 sm:w-7"
          >
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        ) : null}

        <button
          type="button"
          onClick={() => onEdit(task)}
          aria-label={`Edit "${task.title}"`}
          title="Edit task"
          className="flex h-8 w-8 items-center justify-center rounded-lg text-ink-subtle transition-colors hover:bg-surface-muted hover:text-ink sm:h-7 sm:w-7"
        >
          <Pencil className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
