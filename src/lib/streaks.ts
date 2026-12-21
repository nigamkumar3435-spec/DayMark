import {
  addDays,
  diffDays,
  getDateRange,
  getWeekStartMonday,
  isValidDateKey,
} from "./dates";
import type { HabitDayEntry, HabitRecord, HabitWithStats } from "./types";

/**
 * Pure, timezone-safe habit streak & consistency calculation.
 * Expects `todayKey` and `loggedDates` to already be `YYYY-MM-DD` strings
 * in the user's configured timezone.
 */
export function computeStreaks(
  loggedDatesInput: Iterable<string>,
  referenceDateKey: string
): { currentStreak: number; bestStreak: number } {
  const uniqueDates = new Set<string>();
  for (const d of loggedDatesInput) {
    if (isValidDateKey(d)) {
      uniqueDates.add(d);
    }
  }

  if (uniqueDates.size === 0) {
    return { currentStreak: 0, bestStreak: 0 };
  }

  // Current streak: anchor on referenceDateKey if logged, otherwise yesterday
  // so an active streak doesn't drop to 0 before the user checks off today.
  let currentStreak = 0;
  let cursor = referenceDateKey;
  if (!uniqueDates.has(cursor)) {
    const yesterday = addDays(referenceDateKey, -1);
    if (uniqueDates.has(yesterday)) {
      cursor = yesterday;
    } else {
      cursor = "";
    }
  }

  if (cursor) {
    while (uniqueDates.has(cursor)) {
      currentStreak += 1;
      cursor = addDays(cursor, -1);
    }
  }

  // Best streak: scan sorted ascending unique dates.
  const sorted = Array.from(uniqueDates).sort();
  let bestStreak = 1;
  let running = 1;
  for (let i = 1; i < sorted.length; i += 1) {
    const prev = sorted[i - 1];
    const curr = sorted[i];
    if (prev && curr && diffDays(prev, curr) === 1) {
      running += 1;
      if (running > bestStreak) {
        bestStreak = running;
      }
    } else {
      running = 1;
    }
  }

  return { currentStreak, bestStreak };
}

export function buildHabitWithStats(
  habit: HabitRecord,
  loggedDatesInput: Iterable<string>,
  referenceDateKey: string,
  streakAnchorDateKey: string = referenceDateKey
): HabitWithStats {
  const dateSet = new Set<string>();
  for (const d of loggedDatesInput) {
    if (isValidDateKey(d)) {
      dateSet.add(d);
    }
  }

  const { currentStreak, bestStreak } = computeStreaks(
    dateSet,
    streakAnchorDateKey
  );

  const last7Keys = getDateRange(referenceDateKey, 7);
  const last30Keys = getDateRange(referenceDateKey, 30);

  const last7Days: HabitDayEntry[] = last7Keys.map((date) => ({
    date,
    completed: dateSet.has(date),
  }));

  const last30Days: HabitDayEntry[] = last30Keys.map((date) => ({
    date,
    completed: dateSet.has(date),
  }));

  const weekStart = getWeekStartMonday(referenceDateKey);
  let weeklyCompleted = 0;
  for (let i = 0; i < 7; i += 1) {
    const key = addDays(weekStart, i);
    if (dateSet.has(key)) {
      weeklyCompleted += 1;
    }
  }

  const loggedCount30d = last30Days.filter((entry) => entry.completed).length;
  const targetCount30d = Math.max(
    1,
    Math.round((habit.targetDaysPerWeek / 7) * 30)
  );
  const completionRate30d = Math.min(
    100,
    Math.round((loggedCount30d / targetCount30d) * 100)
  );

  return {
    ...habit,
    currentStreak,
    bestStreak,
    completedOnDate: dateSet.has(referenceDateKey),
    weeklyCompleted,
    loggedCount30d,
    targetCount30d,
    completionRate30d,
    last7Days,
    last30Days,
  };
}
