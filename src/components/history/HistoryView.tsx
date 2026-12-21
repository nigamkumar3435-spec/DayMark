"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  Calendar,
  Check,
  CheckCircle2,
  Flame,
  MoonStar,
  Smile,
} from "lucide-react";
import {
  formatMonthDayLabel,
  formatShortDate,
  formatWeekdayShort,
} from "@/lib/dates";
import { getHistoryCache, saveHistoryCache } from "@/lib/offline/db";
import { isBrowserOnline } from "@/lib/offline/sync";
import {
  MOOD_META,
  type HistoryDaySummary,
  type HistoryResponse,
} from "@/lib/types";

function getIntensityClass(day: HistoryDaySummary): string {
  const habitRatio =
    day.habitsActive > 0 ? day.habitsCompleted / day.habitsActive : 0;
  const score =
    day.tasksCompleted + (day.hasReview ? 1 : 0) + Math.round(habitRatio * 2);

  if (score === 0) return "bg-surface-muted/70 border-transparent text-ink-subtle";
  if (score <= 1)
    return "bg-emerald-100 border-emerald-200/70 text-emerald-900 dark:bg-emerald-900/35 dark:border-emerald-700/40 dark:text-emerald-200";
  if (score <= 3)
    return "bg-emerald-200/90 border-emerald-300/70 text-emerald-950 dark:bg-emerald-700/45 dark:border-emerald-600/40 dark:text-emerald-100";
  return "bg-accent border-accent text-white";
}

function MoodTrendChart({
  days,
  selectedDate,
  onSelectDate,
}: {
  days: HistoryDaySummary[];
  selectedDate: string;
  onSelectDate: (date: string) => void;
}) {
  const points = useMemo(() => {
    const width = 620;
    const height = 104;
    const padX = 18;
    const padY = 14;
    const innerW = width - padX * 2;
    const innerH = height - padY * 2;

    const coords = days
      .map((day, idx) => {
        if (!day.mood) return null;
        const x =
          days.length > 1
            ? padX + (idx / (days.length - 1)) * innerW
            : width / 2;
        const score = MOOD_META[day.mood].score; // 1..5
        const y = padY + ((5 - score) / 4) * innerH;
        return { date: day.date, x, y, mood: day.mood, score };
      })
      .filter((p): p is NonNullable<typeof p> => p !== null);

    return { width, height, padX, padY, innerH, coords };
  }, [days]);

  if (points.coords.length === 0) {
    return (
      <div className="flex h-24 items-center justify-center rounded-xl bg-surface-muted/50 text-xs text-ink-subtle">
        Save evening reviews to visualize your mood trend over 30 days.
      </div>
    );
  }

  const linePath = points.coords
    .map((p, i) => `${i === 0 ? "M" : "L"} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(" ");

  return (
    <div className="w-full overflow-x-auto">
      <svg
        viewBox={`0 0 ${points.width} ${points.height}`}
        className="h-28 w-full min-w-[320px]"
        role="img"
        aria-label="30-day mood trend line chart"
      >
        {/* Guide lines */}
        {[1, 3, 5].map((score) => {
          const y = points.padY + ((5 - score) / 4) * points.innerH;
          return (
            <g key={score}>
              <line
                x1={points.padX}
                x2={points.width - points.padX}
                y1={y}
                y2={y}
                stroke="var(--dm-border)"
                strokeDasharray="3 4"
                strokeWidth={1}
              />
            </g>
          );
        })}

        {points.coords.length > 1 ? (
          <path
            d={linePath}
            fill="none"
            stroke="var(--dm-accent)"
            strokeWidth={2.2}
            strokeLinecap="round"
            strokeLinejoin="round"
            opacity={0.85}
          />
        ) : null}

        {points.coords.map((p) => {
          const selected = p.date === selectedDate;
          return (
            <g key={p.date}>
              <circle
                cx={p.x}
                cy={p.y}
                r={selected ? 7 : 5}
                fill={selected ? "var(--dm-accent)" : "var(--dm-surface)"}
                stroke="var(--dm-accent)"
                strokeWidth={2}
                className="cursor-pointer transition-all"
                onClick={() => onSelectDate(p.date)}
              >
                <title>
                  {formatShortDate(p.date)}: {MOOD_META[p.mood].label}
                </title>
              </circle>
            </g>
          );
        })}
      </svg>
      <div className="mt-1 flex items-center justify-between text-[10.5px] text-ink-subtle">
        <span>{formatShortDate(days[0]?.date ?? "")}</span>
        <span>Stressed (1) · Okay (3) · Great (5)</span>
        <span>{formatShortDate(days[days.length - 1]?.date ?? "")}</span>
      </div>
    </div>
  );
}

export function HistoryView({ data: initialData }: { data: HistoryResponse }) {
  const [data, setData] = useState<HistoryResponse>(initialData);

  useEffect(() => {
    void (async () => {
      if (!isBrowserOnline()) {
        const cached = await getHistoryCache("30d");
        if (cached) setData(cached);
        return;
      }
      await saveHistoryCache("30d", initialData);
    })();
  }, [initialData]);

  const defaultSelected = useMemo(() => {
    const withReviewOrTasks = [...data.days]
      .reverse()
      .find((d) => d.hasReview || d.tasksCompleted > 0 || d.tasksTotal > 0);
    return withReviewOrTasks?.date ?? data.todayKey;
  }, [data.days, data.todayKey]);

  const [selectedDate, setSelectedDate] = useState(defaultSelected);
  const [filterMode, setFilterMode] = useState<"all" | "reviews">("all");

  const selectedDay =
    data.days.find((d) => d.date === selectedDate) ??
    data.days[data.days.length - 1];

  const feedDays = useMemo(() => {
    const desc = [...data.days].reverse();
    if (filterMode === "reviews") {
      return desc.filter((d) => d.hasReview);
    }
    return desc.filter(
      (d) =>
        d.hasReview ||
        d.tasksTotal > 0 ||
        d.habitsCompleted > 0 ||
        d.date === data.todayKey
    );
  }, [data.days, data.todayKey, filterMode]);

  const habitsById = useMemo(() => {
    const map = new Map<string, { title: string; color: string }>();
    for (const h of data.habits) {
      map.set(h.id, { title: h.title, color: h.color });
    }
    return map;
  }, [data.habits]);

  return (
    <div className="animate-dm-fade-up space-y-6">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight text-ink sm:text-[28px]">
          History
        </h1>
        <p className="mt-1 text-sm text-ink-muted">
          Your last 30 days of completed work, habit consistency, mood trend,
          and evening reflections.
        </p>
      </header>

      {/* 30-day Summary KPI cards */}
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="dm-card dm-card-interactive rounded-2xl p-4">
          <div className="flex items-center gap-1.5 text-xs font-medium text-ink-subtle">
            <CheckCircle2 className="h-3.5 w-3.5 text-accent" />
            Tasks finished
          </div>
          <p className="mt-2 text-2xl font-semibold tracking-tight text-ink tabular-nums">
            {data.totals.tasksFinished}
          </p>
          <p className="mt-0.5 text-[11px] text-ink-subtle tabular-nums">
            of {data.totals.tasksTotal} scheduled (30d)
          </p>
        </div>

        <div className="dm-card dm-card-interactive rounded-2xl p-4">
          <div className="flex items-center gap-1.5 text-xs font-medium text-ink-subtle">
            <Flame className="h-3.5 w-3.5 text-amber-500" />
            Habit rate
          </div>
          <p className="mt-2 text-2xl font-semibold tracking-tight text-ink tabular-nums">
            {data.totals.habitCompletionRate}%
          </p>
          <p className="mt-0.5 text-[11px] text-ink-subtle tabular-nums">
            {data.totals.habitCheckoffs} / {data.totals.habitPossible} target
          </p>
        </div>

        <div className="dm-card dm-card-interactive rounded-2xl p-4">
          <div className="flex items-center gap-1.5 text-xs font-medium text-ink-subtle">
            <Smile className="h-3.5 w-3.5 text-teal-500" />
            Avg mood
          </div>
          <p className="mt-2 text-2xl font-semibold tracking-tight text-ink tabular-nums">
            {data.totals.averageMoodScore !== null
              ? `${data.totals.averageMoodScore}`
              : "—"}
          </p>
          <p className="mt-0.5 text-[11px] text-ink-subtle">
            out of 5.0
          </p>
        </div>

        <div className="dm-card dm-card-interactive rounded-2xl p-4">
          <div className="flex items-center gap-1.5 text-xs font-medium text-ink-subtle">
            <MoonStar className="h-3.5 w-3.5 text-indigo-400" />
            Evening reviews
          </div>
          <p className="mt-2 text-2xl font-semibold tracking-tight text-ink tabular-nums">
            {data.totals.reviewsLogged}
          </p>
          <p className="mt-0.5 text-[11px] text-ink-subtle">
            saved in last 30 days
          </p>
        </div>
      </section>

      {/* 30-day Calendar Grid */}
      <section className="dm-card rounded-2xl p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-sm font-semibold tracking-tight text-ink">
            <Calendar className="h-4 w-4 text-ink-subtle" />
            30-day activity calendar
          </h2>
          <div className="flex items-center gap-1.5 text-[10.5px] text-ink-subtle">
            <span>Less</span>
            <span className="h-3 w-3 rounded bg-surface-muted" />
            <span className="h-3 w-3 rounded bg-emerald-100 dark:bg-emerald-900/35" />
            <span className="h-3 w-3 rounded bg-emerald-200 dark:bg-emerald-700/45" />
            <span className="h-3 w-3 rounded bg-accent" />
            <span>More</span>
          </div>
        </div>

        <div className="grid grid-cols-6 gap-2 sm:grid-cols-10">
          {data.days.map((day) => {
            const selected = day.date === selectedDate;
            const isToday = day.date === data.todayKey;
            return (
              <button
                key={day.date}
                type="button"
                onClick={() => setSelectedDate(day.date)}
                aria-label={`${formatMonthDayLabel(day.date)}: ${
                  day.tasksCompleted
                } tasks done, ${day.habitsCompleted} habits`}
                className={`relative flex flex-col items-center justify-center rounded-xl border px-1 py-2 text-center transition-all hover:scale-[1.03] ${getIntensityClass(
                  day
                )} ${selected ? "ring-2 ring-ink ring-offset-2 ring-offset-surface" : ""}`}
              >
                <span className="text-[9.5px] font-medium opacity-75">
                  {formatWeekdayShort(day.date)}
                </span>
                <span className="text-xs font-semibold tabular-nums">
                  {day.date.slice(8, 10)}
                </span>
                <span className="mt-0.5 flex h-3 items-center gap-0.5 text-[9.5px]">
                  {day.mood ? (
                    <span title={MOOD_META[day.mood].label}>
                      {MOOD_META[day.mood].emoji}
                    </span>
                  ) : isToday ? (
                    <span className="h-1.5 w-1.5 rounded-full bg-current opacity-60" />
                  ) : null}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Mood Trend Chart */}
      <section className="dm-card rounded-2xl p-5">
        <h2 className="mb-3 text-sm font-semibold tracking-tight text-ink">
          Mood trend
        </h2>
        <MoodTrendChart
          days={data.days}
          selectedDate={selectedDate}
          onSelectDate={setSelectedDate}
        />
      </section>

      {/* Selected Day Detail */}
      {selectedDay ? (
        <section className="dm-card rounded-2xl p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border-subtle pb-3.5">
            <div>
              <h2 className="text-base font-semibold tracking-tight text-ink">
                {formatMonthDayLabel(selectedDay.date)}
              </h2>
              <p className="mt-0.5 text-xs text-ink-subtle tabular-nums">
                {selectedDay.tasksCompleted} / {selectedDay.tasksTotal} tasks
                done · {selectedDay.habitsCompleted} /{" "}
                {selectedDay.habitsActive} habits
              </p>
            </div>
            <Link
              href={
                selectedDay.date === data.todayKey
                  ? "/today"
                  : `/today?date=${selectedDay.date}`
              }
              className="inline-flex items-center gap-1 rounded-xl border border-border-subtle bg-canvas px-3 py-1.5 text-xs font-medium text-ink-muted transition-colors hover:bg-surface-muted hover:text-ink"
            >
              Open day
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="mt-4 grid gap-5 md:grid-cols-2">
            {/* Tasks column */}
            <div className="space-y-2">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-ink-subtle">
                Tasks
              </h3>
              {selectedDay.tasks.length === 0 ? (
                <p className="text-xs text-ink-subtle">No tasks scheduled.</p>
              ) : (
                <ul className="space-y-1.5">
                  {selectedDay.tasks.map((task) => (
                    <li
                      key={task.id}
                      className="flex items-start gap-2 rounded-xl bg-canvas px-3 py-2 text-xs"
                    >
                      <span
                        className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
                          task.isCompleted
                            ? "border-accent bg-accent text-white"
                            : "border-border-strong"
                        }`}
                      >
                        {task.isCompleted ? (
                          <Check className="h-2.5 w-2.5" strokeWidth={3} />
                        ) : null}
                      </span>
                      <span
                        className={
                          task.isCompleted
                            ? "text-ink-subtle line-through"
                            : "text-ink"
                        }
                      >
                        {task.title}
                      </span>
                    </li>
                  ))}
                </ul>
              )}

              {selectedDay.completedHabitIds.length > 0 ? (
                <div className="pt-2">
                  <h3 className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-ink-subtle">
                    Habits logged
                  </h3>
                  <div className="flex flex-wrap gap-1.5">
                    {selectedDay.completedHabitIds.map((hid) => {
                      const info = habitsById.get(hid);
                      if (!info) return null;
                      return (
                        <span
                          key={hid}
                          className="inline-flex items-center gap-1.5 rounded-full border border-border-subtle bg-canvas px-2.5 py-1 text-[11px] font-medium text-ink"
                        >
                          <span
                            className="h-2 w-2 rounded-full"
                            style={{ backgroundColor: info.color }}
                          />
                          {info.title}
                        </span>
                      );
                    })}
                  </div>
                </div>
              ) : null}
            </div>

            {/* Review column */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold uppercase tracking-wide text-ink-subtle">
                  Evening Review
                </h3>
                {selectedDay.review ? (
                  <span
                    className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium ${
                      MOOD_META[selectedDay.review.mood].colorClass
                    }`}
                  >
                    <span>{MOOD_META[selectedDay.review.mood].emoji}</span>
                    {MOOD_META[selectedDay.review.mood].label}
                  </span>
                ) : null}
              </div>

              {selectedDay.review ? (
                <div className="space-y-2.5 rounded-xl bg-canvas p-3.5 text-xs leading-relaxed">
                  {selectedDay.review.wins ? (
                    <div>
                      <p className="font-semibold text-ink-muted">Wins</p>
                      <p className="mt-0.5 whitespace-pre-wrap text-ink">
                        {selectedDay.review.wins}
                      </p>
                    </div>
                  ) : null}
                  {selectedDay.review.blockers ? (
                    <div>
                      <p className="font-semibold text-ink-muted">Blockers</p>
                      <p className="mt-0.5 whitespace-pre-wrap text-ink">
                        {selectedDay.review.blockers}
                      </p>
                    </div>
                  ) : null}
                  {selectedDay.review.tomorrowNote ? (
                    <div>
                      <p className="font-semibold text-ink-muted">
                        Note for tomorrow
                      </p>
                      <p className="mt-0.5 whitespace-pre-wrap text-ink">
                        {selectedDay.review.tomorrowNote}
                      </p>
                    </div>
                  ) : null}
                  {!selectedDay.review.wins &&
                  !selectedDay.review.blockers &&
                  !selectedDay.review.tomorrowNote ? (
                    <p className="text-ink-subtle">Mood logged without notes.</p>
                  ) : null}
                </div>
              ) : (
                <div className="rounded-xl border border-dashed border-border-strong px-4 py-6 text-center text-xs text-ink-subtle">
                  No evening review saved for this day.
                </div>
              )}
            </div>
          </div>
        </section>
      ) : null}

      {/* Past Days List */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold tracking-tight text-ink">
            Recent log
          </h2>
          <div className="flex rounded-xl border border-border-subtle bg-surface p-0.5">
            <button
              type="button"
              onClick={() => setFilterMode("all")}
              className={`rounded-lg px-2.5 py-1 text-xs font-medium transition-colors ${
                filterMode === "all"
                  ? "bg-surface-muted text-ink"
                  : "text-ink-muted hover:text-ink"
              }`}
            >
              All active days
            </button>
            <button
              type="button"
              onClick={() => setFilterMode("reviews")}
              className={`rounded-lg px-2.5 py-1 text-xs font-medium transition-colors ${
                filterMode === "reviews"
                  ? "bg-surface-muted text-ink"
                  : "text-ink-muted hover:text-ink"
              }`}
            >
              Reviews only
            </button>
          </div>
        </div>

        {feedDays.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-border-strong py-8 text-center text-xs text-ink-subtle">
            No entries match this filter yet.
          </p>
        ) : (
          <div className="space-y-2">
            {feedDays.map((day) => {
              const selected = day.date === selectedDate;
              return (
                <button
                  key={day.date}
                  type="button"
                  onClick={() => setSelectedDate(day.date)}
                  className={`flex w-full items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-left transition-colors ${
                    selected
                      ? "border-accent/40 bg-accent-soft/45"
                      : "border-border-subtle bg-surface hover:border-border-strong"
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-medium text-ink">
                        {formatMonthDayLabel(day.date)}
                      </span>
                      {day.review ? (
                        <span
                          className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10.5px] font-medium ${
                            MOOD_META[day.review.mood].colorClass
                          }`}
                        >
                          {MOOD_META[day.review.mood].emoji}{" "}
                          {MOOD_META[day.review.mood].label}
                        </span>
                      ) : null}
                    </div>
                    {day.review?.wins ? (
                      <p className="mt-1 line-clamp-1 text-xs text-ink-subtle">
                        {day.review.wins}
                      </p>
                    ) : null}
                  </div>
                  <div className="shrink-0 text-right text-xs text-ink-subtle tabular-nums">
                    <div>
                      {day.tasksCompleted}/{day.tasksTotal} tasks
                    </div>
                    <div>
                      {day.habitsCompleted}/{day.habitsActive} habits
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
