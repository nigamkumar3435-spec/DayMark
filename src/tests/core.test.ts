import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {
  addDays,
  diffDays,
  getDateRange,
  getTodayInTimezone,
  getWeekStartMonday,
  isValidDateKey,
  resolveTimezone,
} from "../lib/dates";
import { buildHabitWithStats, computeStreaks } from "../lib/streaks";
import { safeHref, safeRedirectPath, detectInboxType } from "../lib/urls";
import { hashPassword, verifyPassword } from "../lib/auth/password";
import { closeDbForTests, getDb, newId } from "../lib/db";
import {
  carryForwardTasks,
  convertInboxItemToTask,
  createHabit,
  createInboxItem,
  createTask,
  deleteHabit,
  deleteInboxItem,
  deleteTask,
  getDailyReview,
  getHistoryData,
  getTaskByIdForUser,
  listInboxItems,
  listTasksForDate,
  toggleHabitLog,
  updateHabit,
  updateTask,
  upsertDailyReview,
} from "../lib/db/queries";
import { ensureDemoUser, DEMO_EMAIL } from "../lib/db/seed";

describe("Timezone-safe dates", () => {
  it("validates real calendar dates and rejects invalid dates", () => {
    assert.equal(isValidDateKey("2026-12-21"), true);
    assert.equal(isValidDateKey("2024-02-29"), true);
    assert.equal(isValidDateKey("2026-02-29"), false);
    assert.equal(isValidDateKey("2026-13-01"), false);
    assert.equal(isValidDateKey("2026-2-1"), false);
  });

  it("resolves today accurately across timezone boundaries", () => {
    // 2026-12-21T23:30:00Z -> still Dec 21 in UTC/NY, already Dec 22 in Asia/Kolkata & Tokyo
    const instant = new Date("2026-12-21T23:30:00Z");
    assert.equal(getTodayInTimezone("UTC", instant), "2026-12-21");
    assert.equal(getTodayInTimezone("America/New_York", instant), "2026-12-21");
    assert.equal(getTodayInTimezone("Asia/Kolkata", instant), "2026-12-22");
    assert.equal(getTodayInTimezone("Asia/Tokyo", instant), "2026-12-22");
  });

  it("handles DST transitions cleanly in date arithmetic", () => {
    assert.equal(addDays("2026-03-07", 2), "2026-03-09");
    assert.equal(diffDays("2026-03-07", "2026-03-09"), 2);
    assert.equal(getWeekStartMonday("2026-12-27"), "2026-12-21"); // Sunday -> Monday
    assert.deepEqual(getDateRange("2026-12-03", 3), [
      "2026-12-01",
      "2026-12-02",
      "2026-12-03",
    ]);
    assert.equal(resolveTimezone("Mars/Olympus_Mons"), "UTC");
  });
});

describe("Habit streaks", () => {
  it("computes active streak including today or yesterday grace window", () => {
    const withToday = computeStreaks(
      ["2026-12-21", "2026-12-20", "2026-12-19", "2026-12-15"],
      "2026-12-21"
    );
    assert.deepEqual(withToday, { currentStreak: 3, bestStreak: 3 });

    const graceYesterday = computeStreaks(
      ["2026-12-20", "2026-12-19", "2026-12-10", "2026-12-09", "2026-12-08", "2026-12-07"],
      "2026-12-21"
    );
    assert.deepEqual(graceYesterday, { currentStreak: 2, bestStreak: 4 });

    const broken = computeStreaks(["2026-12-19", "2026-12-18"], "2026-12-21");
    assert.deepEqual(broken, { currentStreak: 0, bestStreak: 2 });
  });

  it("builds weekly and 30-day completion stats accurately", () => {
    const stats = buildHabitWithStats(
      {
        id: "h1",
        userId: "u1",
        title: "Read",
        color: "#059669",
        targetDaysPerWeek: 7,
        isArchived: false,
        createdAt: "2026-11-01T00:00:00Z",
      },
      ["2026-12-21", "2026-12-20", "2026-12-19"],
      "2026-12-21"
    );
    assert.equal(stats.completedOnDate, true);
    assert.equal(stats.currentStreak, 3);
    assert.equal(stats.weeklyCompleted, 1); // 2026-12-21 is Monday
    assert.equal(stats.last7Days.length, 7);
    assert.equal(stats.last30Days.length, 30);
    assert.equal(stats.loggedCount30d, 3);
  });
});

describe("URL & password security helpers", () => {
  it("sanitizes unsafe hrefs and redirects", () => {
    assert.equal(safeHref("javascript:alert(1)"), null);
    assert.equal(safeHref("https://example.com/path"), "https://example.com/path");
    assert.equal(detectInboxType("https://linear.app"), "link");
    assert.equal(detectInboxType("just a note"), null);
    assert.equal(safeRedirectPath("//evil.com"), "/today");
    assert.equal(safeRedirectPath("/habits"), "/habits");
  });

  it("hashes and verifies passwords with timing-safe scrypt", () => {
    const hash = hashPassword("StrongPass!123");
    assert.equal(verifyPassword("StrongPass!123", hash), true);
    assert.equal(verifyPassword("WrongPass", hash), false);
  });
});

describe("Database isolation & core flows", () => {
  let tmpDir = "";
  let userA = "";
  let userB = "";

  before(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "daymark-test-"));
    process.env.DATABASE_PATH = path.join(tmpDir, "test.db");
    const db = getDb();
    userA = newId();
    userB = newId();
    const now = new Date().toISOString();
    const insertUser = db.prepare(`
      INSERT INTO users (id, name, email, passwordHash, dailyTaskLimit, timezone, isDemo, createdAt)
      VALUES (?, ?, ?, NULL, 3, 'Asia/Kolkata', 0, ?)
    `);
    insertUser.run(userA, "Alice", "alice@test.local", now);
    insertUser.run(userB, "Bob", "bob@test.local", now);
  });

  after(() => {
    closeDbForTests();
    delete process.env.DATABASE_PATH;
    if (tmpDir) {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it("isolates tasks across users and handles carry forward", () => {
    const taskA = createTask(userA, {
      title: "Alice secret task",
      scheduledDate: "2026-12-21",
      isTopPriority: true,
      category: "work",
    });

    assert.equal(getTaskByIdForUser(userB, taskA.id), null);
    assert.equal(updateTask(userB, taskA.id, { title: "Hijack" }), null);
    assert.equal(deleteTask(userB, taskA.id), false);
    assert.equal(listTasksForDate(userB, "2026-12-21").length, 0);

    const moved = carryForwardTasks(userA, [taskA.id], "2026-12-22");
    assert.equal(moved.length, 1);
    assert.equal(moved[0]?.scheduledDate, "2026-12-22");
  });

  it("converts inbox item to today task atomically & enforces ownership", () => {
    const item = createInboxItem(userA, {
      content: "Review pull request #42",
      type: "note",
    });
    assert.equal(convertInboxItemToTask(userB, item.id, { scheduledDate: "2026-12-21" }), null);
    assert.equal(deleteInboxItem(userB, item.id), false);

    const result = convertInboxItemToTask(userA, item.id, {
      scheduledDate: "2026-12-21",
    });
    assert.ok(result);
    assert.equal(result.task.title, "Review pull request #42");
    assert.equal(result.inboxItem.isArchived, true);
    assert.equal(listInboxItems(userA, { archived: false }).length, 0);
  });

  it("toggles habit logs with unique constraint and updates streaks", () => {
    const habit = createHabit(userA, {
      title: "Meditate",
      color: "#059669",
      targetDaysPerWeek: 7,
    });
    assert.equal(toggleHabitLog(userB, habit.id, "2026-12-21", "2026-12-21"), null);
    assert.equal(updateHabit(userB, habit.id, { title: "Steal" }), null);
    assert.equal(deleteHabit(userB, habit.id), false);

    const r1 = toggleHabitLog(userA, habit.id, "2026-12-20", "2026-12-21", true);
    const r2 = toggleHabitLog(userA, habit.id, "2026-12-21", "2026-12-21", true);
    assert.equal(r1?.completed, true);
    assert.equal(r2?.habit.currentStreak, 2);

    const r3 = toggleHabitLog(userA, habit.id, "2026-12-21", "2026-12-21", false);
    assert.equal(r3?.completed, false);
    assert.equal(r3?.habit.currentStreak, 1); // grace window on yesterday
  });

  it("upserts daily reviews and aggregates history", () => {
    upsertDailyReview(userA, {
      reviewDate: "2026-12-21",
      mood: "good",
      wins: "First pass",
      blockers: "",
      tomorrowNote: "Stay calm",
    });
    upsertDailyReview(userA, {
      reviewDate: "2026-12-21",
      mood: "great",
      wins: "Updated win",
      blockers: "None",
      tomorrowNote: "Ship it",
    });

    const rev = getDailyReview(userA, "2026-12-21");
    assert.equal(rev?.mood, "great");
    assert.equal(rev?.wins, "Updated win");
    assert.equal(getDailyReview(userB, "2026-12-21"), null);

    const history = getHistoryData(
      {
        id: userA,
        name: "Alice",
        email: "alice@test.local",
        avatarUrl: null,
        hasPassword: false,
        hasGoogle: false,
        dailyTaskLimit: 3,
        timezone: "Asia/Kolkata",
        isDemo: false,
        createdAt: new Date().toISOString(),
      },
      30,
      "2026-12-21"
    );
    assert.equal(history.days.length, 30);
    assert.equal(history.totals.reviewsLogged, 1);
    assert.equal(history.totals.averageMoodScore, 5);
  });

  it("seeds demo workspace idempotently with realistic data", () => {
    const first = ensureDemoUser("Asia/Kolkata");
    const second = ensureDemoUser("Asia/Kolkata");
    assert.equal(first.id, second.id);
    assert.equal(first.email, DEMO_EMAIL);
    const today = getTodayInTimezone(first.timezone);
    assert.equal(listTasksForDate(first.id, today).length, 5);
    assert.equal(listInboxItems(first.id, { archived: false }).length, 3);
  });
});
