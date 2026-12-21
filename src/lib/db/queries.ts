import { getDb, newId, withTransaction } from "./index";
import { addDays, getDateRange, getTodayInTimezone } from "../dates";
import { buildHabitWithStats } from "../streaks";
import {
  MOOD_META,
  type DailyReviewRecord,
  type HabitRecord,
  type HabitWithStats,
  type HistoryDaySummary,
  type HistoryResponse,
  type InboxItemRecord,
  type InboxItemType,
  type ReviewMood,
  type SafeUser,
  type TaskCategory,
  type TaskRecord,
} from "../types";

interface TaskRow {
  id: string;
  userId: string;
  title: string;
  notes: string;
  scheduledDate: string;
  isTopPriority: number;
  category: TaskCategory;
  estimatedMins: number | null;
  isCompleted: number;
  completedAt: string | null;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

interface InboxRow {
  id: string;
  userId: string;
  content: string;
  type: InboxItemType;
  isArchived: number;
  createdAt: string;
}

interface HabitRow {
  id: string;
  userId: string;
  title: string;
  color: string;
  targetDaysPerWeek: number;
  isArchived: number;
  createdAt: string;
}

interface ReviewRow {
  id: string;
  userId: string;
  reviewDate: string;
  mood: ReviewMood;
  wins: string;
  blockers: string;
  tomorrowNote: string;
  createdAt: string;
}

function mapTask(row: TaskRow): TaskRecord {
  return {
    id: row.id,
    userId: row.userId,
    title: row.title,
    notes: row.notes,
    scheduledDate: row.scheduledDate,
    isTopPriority: row.isTopPriority === 1,
    category: row.category,
    estimatedMins: row.estimatedMins,
    isCompleted: row.isCompleted === 1,
    completedAt: row.completedAt,
    sortOrder: row.sortOrder,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

function mapInboxItem(row: InboxRow): InboxItemRecord {
  return {
    id: row.id,
    userId: row.userId,
    content: row.content,
    type: row.type,
    isArchived: row.isArchived === 1,
    createdAt: row.createdAt,
  };
}

function mapHabit(row: HabitRow): HabitRecord {
  return {
    id: row.id,
    userId: row.userId,
    title: row.title,
    color: row.color,
    targetDaysPerWeek: row.targetDaysPerWeek,
    isArchived: row.isArchived === 1,
    createdAt: row.createdAt,
  };
}

function mapReview(row: ReviewRow): DailyReviewRecord {
  return {
    id: row.id,
    userId: row.userId,
    reviewDate: row.reviewDate,
    mood: row.mood,
    wins: row.wins,
    blockers: row.blockers,
    tomorrowNote: row.tomorrowNote,
    createdAt: row.createdAt,
  };
}

// ---------------------------------------------------------------------------
// Tasks
// ---------------------------------------------------------------------------

export function listTasksForDate(
  userId: string,
  scheduledDate: string
): TaskRecord[] {
  const db = getDb();
  const rows = db
    .prepare(`
      SELECT
        id, userId, title, notes, scheduledDate, isTopPriority,
        category, estimatedMins, isCompleted, completedAt, sortOrder,
        createdAt, updatedAt
      FROM tasks
      WHERE userId = ? AND scheduledDate = ?
      ORDER BY isTopPriority DESC, sortOrder ASC, createdAt ASC
    `)
    .all(userId, scheduledDate) as unknown as TaskRow[];
  return rows.map(mapTask);
}

export function listUnfinishedTasksForDate(
  userId: string,
  scheduledDate: string
): TaskRecord[] {
  const db = getDb();
  const rows = db
    .prepare(`
      SELECT
        id, userId, title, notes, scheduledDate, isTopPriority,
        category, estimatedMins, isCompleted, completedAt, sortOrder,
        createdAt, updatedAt
      FROM tasks
      WHERE userId = ? AND scheduledDate = ? AND isCompleted = 0
      ORDER BY isTopPriority DESC, sortOrder ASC, createdAt ASC
    `)
    .all(userId, scheduledDate) as unknown as TaskRow[];
  return rows.map(mapTask);
}

export function getTaskByIdForUser(
  userId: string,
  taskId: string
): TaskRecord | null {
  const db = getDb();
  const row = db
    .prepare(`
      SELECT
        id, userId, title, notes, scheduledDate, isTopPriority,
        category, estimatedMins, isCompleted, completedAt, sortOrder,
        createdAt, updatedAt
      FROM tasks
      WHERE id = ? AND userId = ?
      LIMIT 1
    `)
    .get(taskId, userId) as unknown as TaskRow | undefined;
  return row ? mapTask(row) : null;
}

export function countTopPrioritiesForDate(
  userId: string,
  scheduledDate: string,
  excludeTaskId?: string
): number {
  const db = getDb();
  if (excludeTaskId) {
    const row = db
      .prepare(`
        SELECT COUNT(*) AS cnt
        FROM tasks
        WHERE userId = ? AND scheduledDate = ? AND isTopPriority = 1 AND id != ?
      `)
      .get(userId, scheduledDate, excludeTaskId) as { cnt: number };
    return row.cnt;
  }
  const row = db
    .prepare(`
      SELECT COUNT(*) AS cnt
      FROM tasks
      WHERE userId = ? AND scheduledDate = ? AND isTopPriority = 1
    `)
    .get(userId, scheduledDate) as { cnt: number };
  return row.cnt;
}

export function getNextSortOrder(
  userId: string,
  scheduledDate: string
): number {
  const db = getDb();
  const row = db
    .prepare(
      "SELECT COALESCE(MAX(sortOrder), -1) AS maxOrder FROM tasks WHERE userId = ? AND scheduledDate = ?"
    )
    .get(userId, scheduledDate) as { maxOrder: number };
  return row.maxOrder + 1;
}

export function createTask(
  userId: string,
  input: {
    title: string;
    notes?: string;
    scheduledDate: string;
    isTopPriority?: boolean;
    category?: TaskCategory;
    estimatedMins?: number | null;
  }
): TaskRecord {
  const db = getDb();
  const id = newId();
  const nowIso = new Date().toISOString();
  const sortOrder = getNextSortOrder(userId, input.scheduledDate);

  db.prepare(`
    INSERT INTO tasks (
      id, userId, title, notes, scheduledDate, isTopPriority,
      category, estimatedMins, isCompleted, completedAt, sortOrder,
      createdAt, updatedAt
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, NULL, ?, ?, ?)
  `).run(
    id,
    userId,
    input.title,
    input.notes ?? "",
    input.scheduledDate,
    input.isTopPriority ? 1 : 0,
    input.category ?? "work",
    input.estimatedMins ?? null,
    sortOrder,
    nowIso,
    nowIso
  );

  return getTaskByIdForUser(userId, id)!;
}

export function updateTask(
  userId: string,
  taskId: string,
  patch: {
    title?: string;
    notes?: string;
    scheduledDate?: string;
    isTopPriority?: boolean;
    category?: TaskCategory;
    estimatedMins?: number | null;
    isCompleted?: boolean;
    sortOrder?: number;
  }
): TaskRecord | null {
  const existing = getTaskByIdForUser(userId, taskId);
  if (!existing) return null;

  const nextTitle = patch.title ?? existing.title;
  const nextNotes = patch.notes ?? existing.notes;
  const nextDate = patch.scheduledDate ?? existing.scheduledDate;
  const nextTopPriority = patch.isTopPriority ?? existing.isTopPriority;
  const nextCategory = patch.category ?? existing.category;
  const nextEstimatedMins =
    patch.estimatedMins !== undefined
      ? patch.estimatedMins
      : existing.estimatedMins;
  const nextCompleted = patch.isCompleted ?? existing.isCompleted;
  const nextSortOrder = patch.sortOrder ?? existing.sortOrder;

  let nextCompletedAt = existing.completedAt;
  if (patch.isCompleted !== undefined && patch.isCompleted !== existing.isCompleted) {
    nextCompletedAt = patch.isCompleted ? new Date().toISOString() : null;
  }

  const nowIso = new Date().toISOString();
  const db = getDb();
  db.prepare(`
    UPDATE tasks
    SET title = ?, notes = ?, scheduledDate = ?, isTopPriority = ?,
        category = ?, estimatedMins = ?, isCompleted = ?, completedAt = ?,
        sortOrder = ?, updatedAt = ?
    WHERE id = ? AND userId = ?
  `).run(
    nextTitle,
    nextNotes,
    nextDate,
    nextTopPriority ? 1 : 0,
    nextCategory,
    nextEstimatedMins,
    nextCompleted ? 1 : 0,
    nextCompletedAt,
    nextSortOrder,
    nowIso,
    taskId,
    userId
  );

  return getTaskByIdForUser(userId, taskId);
}

export function deleteTask(userId: string, taskId: string): boolean {
  const db = getDb();
  const result = db
    .prepare("DELETE FROM tasks WHERE id = ? AND userId = ?")
    .run(taskId, userId);
  return Number(result.changes) > 0;
}

export function carryForwardTasks(
  userId: string,
  taskIds: string[],
  targetDate: string
): TaskRecord[] {
  return withTransaction((db) => {
    const moved: TaskRecord[] = [];
    const nowIso = new Date().toISOString();
    let nextOrder = getNextSortOrder(userId, targetDate);

    const selectStmt = db.prepare(
      "SELECT id FROM tasks WHERE id = ? AND userId = ? LIMIT 1"
    );
    const updateStmt = db.prepare(`
      UPDATE tasks
      SET scheduledDate = ?, sortOrder = ?, isCompleted = 0, completedAt = NULL, updatedAt = ?
      WHERE id = ? AND userId = ?
    `);

    for (const id of taskIds) {
      const found = selectStmt.get(id, userId) as { id: string } | undefined;
      if (!found) continue;
      updateStmt.run(targetDate, nextOrder, nowIso, id, userId);
      nextOrder += 1;
      const updated = getTaskByIdForUser(userId, id);
      if (updated) moved.push(updated);
    }

    return moved;
  });
}

export function reorderTasks(
  userId: string,
  scheduledDate: string,
  orderedIds: string[]
): void {
  withTransaction((db) => {
    const nowIso = new Date().toISOString();
    const stmt = db.prepare(`
      UPDATE tasks
      SET sortOrder = ?, updatedAt = ?
      WHERE id = ? AND userId = ? AND scheduledDate = ?
    `);
    orderedIds.forEach((id, index) => {
      stmt.run(index, nowIso, id, userId, scheduledDate);
    });
  });
}

// ---------------------------------------------------------------------------
// Inbox
// ---------------------------------------------------------------------------

export function listInboxItems(
  userId: string,
  options?: {
    archived?: boolean;
    type?: InboxItemType;
    query?: string;
  }
): InboxItemRecord[] {
  const db = getDb();
  const clauses: string[] = ["userId = ?"];
  const params: (string | number)[] = [userId];

  if (options?.archived !== undefined) {
    clauses.push("isArchived = ?");
    params.push(options.archived ? 1 : 0);
  }
  if (options?.type) {
    clauses.push("type = ?");
    params.push(options.type);
  }
  if (options?.query && options.query.trim()) {
    clauses.push("content LIKE ? ESCAPE '\\'");
    const escaped = options.query
      .trim()
      .replace(/\\/g, "\\\\")
      .replace(/%/g, "\\%")
      .replace(/_/g, "\\_");
    params.push(`%${escaped}%`);
  }

  const rows = db
    .prepare(`
      SELECT id, userId, content, type, isArchived, createdAt
      FROM inbox_items
      WHERE ${clauses.join(" AND ")}
      ORDER BY createdAt DESC
    `)
    .all(...params) as unknown as InboxRow[];
  return rows.map(mapInboxItem);
}

export function countActiveInboxItems(userId: string): number {
  const db = getDb();
  const row = db
    .prepare(
      "SELECT COUNT(*) AS cnt FROM inbox_items WHERE userId = ? AND isArchived = 0"
    )
    .get(userId) as { cnt: number };
  return row.cnt;
}

export function getInboxItemByIdForUser(
  userId: string,
  itemId: string
): InboxItemRecord | null {
  const db = getDb();
  const row = db
    .prepare(`
      SELECT id, userId, content, type, isArchived, createdAt
      FROM inbox_items
      WHERE id = ? AND userId = ?
      LIMIT 1
    `)
    .get(itemId, userId) as unknown as InboxRow | undefined;
  return row ? mapInboxItem(row) : null;
}

export function createInboxItem(
  userId: string,
  input: { content: string; type: InboxItemType }
): InboxItemRecord {
  const db = getDb();
  const id = newId();
  const nowIso = new Date().toISOString();
  db.prepare(`
    INSERT INTO inbox_items (id, userId, content, type, isArchived, createdAt)
    VALUES (?, ?, ?, ?, 0, ?)
  `).run(id, userId, input.content, input.type, nowIso);
  return getInboxItemByIdForUser(userId, id)!;
}

export function updateInboxItem(
  userId: string,
  itemId: string,
  patch: { content?: string; type?: InboxItemType; isArchived?: boolean }
): InboxItemRecord | null {
  const existing = getInboxItemByIdForUser(userId, itemId);
  if (!existing) return null;
  const db = getDb();
  db.prepare(`
    UPDATE inbox_items
    SET content = ?, type = ?, isArchived = ?
    WHERE id = ? AND userId = ?
  `).run(
    patch.content ?? existing.content,
    patch.type ?? existing.type,
    (patch.isArchived ?? existing.isArchived) ? 1 : 0,
    itemId,
    userId
  );
  return getInboxItemByIdForUser(userId, itemId);
}

export function deleteInboxItem(userId: string, itemId: string): boolean {
  const db = getDb();
  const result = db
    .prepare("DELETE FROM inbox_items WHERE id = ? AND userId = ?")
    .run(itemId, userId);
  return Number(result.changes) > 0;
}

export function convertInboxItemToTask(
  userId: string,
  itemId: string,
  options: {
    scheduledDate: string;
    isTopPriority?: boolean;
    category?: TaskCategory;
    estimatedMins?: number | null;
  }
): { task: TaskRecord; inboxItem: InboxItemRecord } | null {
  return withTransaction((db) => {
    const item = getInboxItemByIdForUser(userId, itemId);
    if (!item) return null;

    const trimmedTitle =
      item.content.length > 180
        ? `${item.content.slice(0, 177).trimEnd()}...`
        : item.content;
    const notes = item.content.length > 180 || item.type === "link"
      ? item.content
      : "";

    const taskId = newId();
    const nowIso = new Date().toISOString();
    const sortOrder = getNextSortOrder(userId, options.scheduledDate);

    db.prepare(`
      INSERT INTO tasks (
        id, userId, title, notes, scheduledDate, isTopPriority,
        category, estimatedMins, isCompleted, completedAt, sortOrder,
        createdAt, updatedAt
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, NULL, ?, ?, ?)
    `).run(
      taskId,
      userId,
      trimmedTitle,
      notes,
      options.scheduledDate,
      options.isTopPriority ? 1 : 0,
      options.category ?? "work",
      options.estimatedMins ?? null,
      sortOrder,
      nowIso,
      nowIso
    );

    db.prepare(
      "UPDATE inbox_items SET isArchived = 1 WHERE id = ? AND userId = ?"
    ).run(itemId, userId);

    const task = getTaskByIdForUser(userId, taskId)!;
    const updatedItem = getInboxItemByIdForUser(userId, itemId)!;
    return { task, inboxItem: updatedItem };
  });
}

// ---------------------------------------------------------------------------
// Habits & Logs
// ---------------------------------------------------------------------------

export function listHabitsWithStats(
  userId: string,
  referenceDateKey: string,
  options?: { includeArchived?: boolean; streakAnchorDateKey?: string }
): HabitWithStats[] {
  const db = getDb();
  const includeArchived = options?.includeArchived ?? false;
  const streakAnchor = options?.streakAnchorDateKey ?? referenceDateKey;

  const habitRows = db
    .prepare(
      includeArchived
        ? `
          SELECT id, userId, title, color, targetDaysPerWeek, isArchived, createdAt
          FROM habits
          WHERE userId = ?
          ORDER BY isArchived ASC, createdAt ASC
        `
        : `
          SELECT id, userId, title, color, targetDaysPerWeek, isArchived, createdAt
          FROM habits
          WHERE userId = ? AND isArchived = 0
          ORDER BY createdAt ASC
        `
    )
    .all(userId) as unknown as HabitRow[];

  if (habitRows.length === 0) return [];

  const logRows = db
    .prepare("SELECT habitId, loggedDate FROM habit_logs WHERE userId = ?")
    .all(userId) as unknown as { habitId: string; loggedDate: string }[];

  const logsByHabit = new Map<string, string[]>();
  for (const row of logRows) {
    const existing = logsByHabit.get(row.habitId);
    if (existing) {
      existing.push(row.loggedDate);
    } else {
      logsByHabit.set(row.habitId, [row.loggedDate]);
    }
  }

  return habitRows.map((row) =>
    buildHabitWithStats(
      mapHabit(row),
      logsByHabit.get(row.id) ?? [],
      referenceDateKey,
      streakAnchor
    )
  );
}

export function getHabitByIdForUser(
  userId: string,
  habitId: string
): HabitRecord | null {
  const db = getDb();
  const row = db
    .prepare(`
      SELECT id, userId, title, color, targetDaysPerWeek, isArchived, createdAt
      FROM habits
      WHERE id = ? AND userId = ?
      LIMIT 1
    `)
    .get(habitId, userId) as unknown as HabitRow | undefined;
  return row ? mapHabit(row) : null;
}

export function getHabitWithStatsById(
  userId: string,
  habitId: string,
  referenceDateKey: string,
  streakAnchorDateKey: string = referenceDateKey
): HabitWithStats | null {
  const habit = getHabitByIdForUser(userId, habitId);
  if (!habit) return null;
  const db = getDb();
  const logs = db
    .prepare(
      "SELECT loggedDate FROM habit_logs WHERE habitId = ? AND userId = ?"
    )
    .all(habitId, userId) as unknown as { loggedDate: string }[];
  return buildHabitWithStats(
    habit,
    logs.map((l) => l.loggedDate),
    referenceDateKey,
    streakAnchorDateKey
  );
}

export function createHabit(
  userId: string,
  input: { title: string; color: string; targetDaysPerWeek: number }
): HabitRecord {
  const db = getDb();
  const id = newId();
  const nowIso = new Date().toISOString();
  db.prepare(`
    INSERT INTO habits (id, userId, title, color, targetDaysPerWeek, isArchived, createdAt)
    VALUES (?, ?, ?, ?, ?, 0, ?)
  `).run(id, userId, input.title, input.color, input.targetDaysPerWeek, nowIso);
  return getHabitByIdForUser(userId, id)!;
}

export function updateHabit(
  userId: string,
  habitId: string,
  patch: {
    title?: string;
    color?: string;
    targetDaysPerWeek?: number;
    isArchived?: boolean;
  }
): HabitRecord | null {
  const existing = getHabitByIdForUser(userId, habitId);
  if (!existing) return null;
  const db = getDb();
  db.prepare(`
    UPDATE habits
    SET title = ?, color = ?, targetDaysPerWeek = ?, isArchived = ?
    WHERE id = ? AND userId = ?
  `).run(
    patch.title ?? existing.title,
    patch.color ?? existing.color,
    patch.targetDaysPerWeek ?? existing.targetDaysPerWeek,
    (patch.isArchived ?? existing.isArchived) ? 1 : 0,
    habitId,
    userId
  );
  return getHabitByIdForUser(userId, habitId);
}

export function deleteHabit(userId: string, habitId: string): boolean {
  const db = getDb();
  const result = db
    .prepare("DELETE FROM habits WHERE id = ? AND userId = ?")
    .run(habitId, userId);
  return Number(result.changes) > 0;
}

export function toggleHabitLog(
  userId: string,
  habitId: string,
  loggedDate: string,
  todayKey: string,
  explicitCompleted?: boolean
): { habit: HabitWithStats; completed: boolean } | null {
  const habit = getHabitByIdForUser(userId, habitId);
  if (!habit) return null;

  const db = getDb();
  const existing = db
    .prepare(
      "SELECT id FROM habit_logs WHERE habitId = ? AND userId = ? AND loggedDate = ? LIMIT 1"
    )
    .get(habitId, userId, loggedDate) as { id: string } | undefined;

  const nextCompleted =
    explicitCompleted !== undefined ? explicitCompleted : !existing;

  if (nextCompleted && !existing) {
    db.prepare(`
      INSERT OR IGNORE INTO habit_logs (id, habitId, userId, loggedDate, createdAt)
      VALUES (?, ?, ?, ?, ?)
    `).run(newId(), habitId, userId, loggedDate, new Date().toISOString());
  } else if (!nextCompleted && existing) {
    db.prepare(
      "DELETE FROM habit_logs WHERE habitId = ? AND userId = ? AND loggedDate = ?"
    ).run(habitId, userId, loggedDate);
  }

  const updated = getHabitWithStatsById(userId, habitId, loggedDate, todayKey)!;
  return { habit: updated, completed: nextCompleted };
}

// ---------------------------------------------------------------------------
// Daily Reviews
// ---------------------------------------------------------------------------

export function getDailyReview(
  userId: string,
  reviewDate: string
): DailyReviewRecord | null {
  const db = getDb();
  const row = db
    .prepare(`
      SELECT id, userId, reviewDate, mood, wins, blockers, tomorrowNote, createdAt
      FROM daily_reviews
      WHERE userId = ? AND reviewDate = ?
      LIMIT 1
    `)
    .get(userId, reviewDate) as unknown as ReviewRow | undefined;
  return row ? mapReview(row) : null;
}

export function upsertDailyReview(
  userId: string,
  input: {
    reviewDate: string;
    mood: ReviewMood;
    wins: string;
    blockers: string;
    tomorrowNote: string;
  }
): DailyReviewRecord {
  const db = getDb();
  const nowIso = new Date().toISOString();
  db.prepare(`
    INSERT INTO daily_reviews (
      id, userId, reviewDate, mood, wins, blockers, tomorrowNote, createdAt
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(userId, reviewDate) DO UPDATE SET
      mood = excluded.mood,
      wins = excluded.wins,
      blockers = excluded.blockers,
      tomorrowNote = excluded.tomorrowNote,
      createdAt = excluded.createdAt
  `).run(
    newId(),
    userId,
    input.reviewDate,
    input.mood,
    input.wins,
    input.blockers,
    input.tomorrowNote,
    nowIso
  );
  return getDailyReview(userId, input.reviewDate)!;
}

// ---------------------------------------------------------------------------
// Combined Daily Payload & 30-day History
// ---------------------------------------------------------------------------

export function getTodayDashboardData(user: SafeUser, dateKey: string) {
  const todayKey = getTodayInTimezone(user.timezone);
  const yesterdayKey = addDays(todayKey, -1);

  const tasks = listTasksForDate(user.id, dateKey);
  const yesterdayUnfinished =
    dateKey === todayKey
      ? listUnfinishedTasksForDate(user.id, yesterdayKey)
      : [];
  const habits = listHabitsWithStats(user.id, dateKey, {
    includeArchived: false,
    streakAnchorDateKey: todayKey,
  });
  const review = getDailyReview(user.id, dateKey);
  const activeInboxCount = countActiveInboxItems(user.id);

  return {
    dateKey,
    todayKey,
    yesterdayKey,
    dailyTaskLimit: user.dailyTaskLimit,
    timezone: user.timezone,
    tasks,
    yesterdayUnfinished,
    habits,
    review,
    activeInboxCount,
  };
}

export function getHistoryData(
  user: SafeUser,
  rangeDays = 30,
  endDateParam?: string
): HistoryResponse {
  const db = getDb();
  const todayKey = getTodayInTimezone(user.timezone);
  const rangeEnd = endDateParam ?? todayKey;
  const dateKeys = getDateRange(rangeEnd, rangeDays);
  const rangeStart = dateKeys[0] ?? rangeEnd;

  const taskRows = db
    .prepare(`
      SELECT
        id, userId, title, notes, scheduledDate, isTopPriority,
        category, estimatedMins, isCompleted, completedAt, sortOrder,
        createdAt, updatedAt
      FROM tasks
      WHERE userId = ? AND scheduledDate BETWEEN ? AND ?
      ORDER BY scheduledDate DESC, isTopPriority DESC, sortOrder ASC, createdAt ASC
    `)
    .all(user.id, rangeStart, rangeEnd) as unknown as TaskRow[];

  const habitRows = db
    .prepare(`
      SELECT id, userId, title, color, targetDaysPerWeek, isArchived, createdAt
      FROM habits
      WHERE userId = ?
      ORDER BY isArchived ASC, createdAt ASC
    `)
    .all(user.id) as unknown as HabitRow[];

  const logRows = db
    .prepare(`
      SELECT habitId, loggedDate
      FROM habit_logs
      WHERE userId = ? AND loggedDate BETWEEN ? AND ?
    `)
    .all(user.id, rangeStart, rangeEnd) as unknown as {
    habitId: string;
    loggedDate: string;
  }[];

  const reviewRows = db
    .prepare(`
      SELECT id, userId, reviewDate, mood, wins, blockers, tomorrowNote, createdAt
      FROM daily_reviews
      WHERE userId = ? AND reviewDate BETWEEN ? AND ?
      ORDER BY reviewDate DESC
    `)
    .all(user.id, rangeStart, rangeEnd) as unknown as ReviewRow[];

  const tasksByDate = new Map<string, TaskRecord[]>();
  for (const r of taskRows) {
    const task = mapTask(r);
    const list = tasksByDate.get(task.scheduledDate);
    if (list) list.push(task);
    else tasksByDate.set(task.scheduledDate, [task]);
  }

  const logsByDate = new Map<string, Set<string>>();
  for (const l of logRows) {
    const set = logsByDate.get(l.loggedDate);
    if (set) set.add(l.habitId);
    else logsByDate.set(l.loggedDate, new Set([l.habitId]));
  }

  const reviewByDate = new Map<string, DailyReviewRecord>();
  for (const r of reviewRows) {
    const rev = mapReview(r);
    reviewByDate.set(rev.reviewDate, rev);
  }

  const activeHabits = habitRows.filter((h) => h.isArchived === 0);
  const activeHabitIds = new Set(activeHabits.map((h) => h.id));

  let tasksFinished = 0;
  let tasksTotal = 0;
  let habitCheckoffs = 0;
  let moodScoreSum = 0;
  let reviewsLogged = 0;

  const days: HistoryDaySummary[] = dateKeys.map((date) => {
    const dayTasks = tasksByDate.get(date) ?? [];
    const completedTasks = dayTasks.filter((t) => t.isCompleted).length;
    tasksTotal += dayTasks.length;
    tasksFinished += completedTasks;

    const completedSet = logsByDate.get(date) ?? new Set<string>();
    const activeCompletedCount = Array.from(completedSet).filter((id) =>
      activeHabitIds.has(id)
    ).length;
    habitCheckoffs += activeCompletedCount;

    const review = reviewByDate.get(date) ?? null;
    if (review) {
      reviewsLogged += 1;
      moodScoreSum += MOOD_META[review.mood].score;
    }

    return {
      date,
      tasksTotal: dayTasks.length,
      tasksCompleted: completedTasks,
      habitsCompleted: activeCompletedCount,
      habitsActive: activeHabits.length,
      mood: review?.mood ?? null,
      hasReview: Boolean(review),
      review,
      tasks: dayTasks,
      completedHabitIds: Array.from(completedSet),
    };
  });

  // Target-aware denominator so habits targeting e.g. 5 days/week are scored fairly.
  const targetPerWeekSum = activeHabits.reduce(
    (acc, h) => acc + h.targetDaysPerWeek,
    0
  );
  const habitPossible =
    activeHabits.length > 0
      ? Math.max(1, Math.round((targetPerWeekSum / 7) * rangeDays))
      : 0;
  const habitCompletionRate =
    habitPossible > 0
      ? Math.min(100, Math.round((habitCheckoffs / habitPossible) * 100))
      : 0;

  return {
    todayKey,
    rangeStart,
    rangeEnd,
    totals: {
      tasksFinished,
      tasksTotal,
      habitCheckoffs,
      habitPossible,
      habitCompletionRate,
      reviewsLogged,
      averageMoodScore:
        reviewsLogged > 0
          ? Number((moodScoreSum / reviewsLogged).toFixed(1))
          : null,
    },
    habits: habitRows.map((h) => ({
      id: h.id,
      title: h.title,
      color: h.color,
      targetDaysPerWeek: h.targetDaysPerWeek,
      isArchived: h.isArchived === 1,
    })),
    days,
  };
}
