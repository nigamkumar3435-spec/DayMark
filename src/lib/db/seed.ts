import { getDb, newId, withTransaction } from "./index";
import { hashPassword } from "../auth/password";
import { addDays, getTodayInTimezone, resolveTimezone } from "../dates";
import type { InboxItemType, ReviewMood, TaskCategory } from "../types";

export const DEMO_EMAIL = "demo@daymark.app";
export const DEMO_PASSWORD = "DaymarkDemo123!";
export const DEMO_NAME = "Maya Lin";

interface SeedTaskSpec {
  offsetDays: number;
  title: string;
  notes?: string;
  isTopPriority?: boolean;
  category: TaskCategory;
  estimatedMins?: number | null;
  isCompleted?: boolean;
}

interface SeedHabitSpec {
  title: string;
  color: string;
  targetDaysPerWeek: number;
  /** Days ago to mark completed (0 = today, 1 = yesterday, ...). */
  loggedOffsets: number[];
}

interface SeedInboxSpec {
  type: InboxItemType;
  content: string;
  hoursAgo: number;
}

interface SeedReviewSpec {
  offsetDays: number;
  mood: ReviewMood;
  wins: string;
  blockers: string;
  tomorrowNote: string;
}

export function seedSampleDataForUser(
  userId: string,
  rawTimezone: string,
  options?: { includeHistory?: boolean }
): void {
  const includeHistory = options?.includeHistory ?? true;
  const timezone = resolveTimezone(rawTimezone);
  const today = getTodayInTimezone(timezone);
  const nowIso = new Date().toISOString();

  const tasks: SeedTaskSpec[] = [
    // Today — 5 tasks (3 top priorities + 2 remaining)
    {
      offsetDays: 0,
      title: "Draft Q1 roadmap memo before standup",
      notes: "Keep it to one page: goals, two trade-offs, and key dates.",
      isTopPriority: true,
      category: "work",
      estimatedMins: 45,
      isCompleted: false,
    },
    {
      offsetDays: 0,
      title: "Finish database indexing lecture notes",
      notes: "Summarize B-tree vs hash index trade-offs with one example.",
      isTopPriority: true,
      category: "study",
      estimatedMins: 35,
      isCompleted: true,
    },
    {
      offsetDays: 0,
      title: "30-minute evening walk outside",
      notes: "Leave headphones behind if the weather is calm.",
      isTopPriority: true,
      category: "health",
      estimatedMins: 30,
      isCompleted: false,
    },
    {
      offsetDays: 0,
      title: "Pick up coffee beans and oat milk",
      notes: "Check if the roastery still has the washed Ethiopia batch.",
      isTopPriority: false,
      category: "errand",
      estimatedMins: 20,
      isCompleted: false,
    },
    {
      offsetDays: 0,
      title: "Reply to Sam about Saturday dinner",
      notes: "",
      isTopPriority: false,
      category: "personal",
      estimatedMins: 10,
      isCompleted: false,
    },
  ];

  if (includeHistory) {
    tasks.push(
      // Yesterday — 2 unfinished for one-click carry forward + 2 completed
      {
        offsetDays: -1,
        title: "Review onboarding checklist copy",
        notes: "Trim redundant step explanations on mobile.",
        isTopPriority: false,
        category: "work",
        estimatedMins: 25,
        isCompleted: false,
      },
      {
        offsetDays: -1,
        title: "Renew library book loan online",
        notes: "Designing Data-Intensive Applications.",
        isTopPriority: false,
        category: "errand",
        estimatedMins: 5,
        isCompleted: false,
      },
      {
        offsetDays: -1,
        title: "Ship analytics export bug fix",
        isTopPriority: true,
        category: "work",
        estimatedMins: 60,
        isCompleted: true,
      },
      {
        offsetDays: -1,
        title: "Mobility stretch & foam roll",
        isTopPriority: false,
        category: "health",
        estimatedMins: 20,
        isCompleted: true,
      },
      // Earlier days for rich /history
      {
        offsetDays: -2,
        title: "Write weekly engineering digest",
        isTopPriority: true,
        category: "work",
        estimatedMins: 40,
        isCompleted: true,
      },
      {
        offsetDays: -2,
        title: "Practice SQL window functions",
        isTopPriority: true,
        category: "study",
        estimatedMins: 45,
        isCompleted: true,
      },
      {
        offsetDays: -2,
        title: "Meal prep lunches for Mon–Wed",
        isTopPriority: false,
        category: "health",
        estimatedMins: 50,
        isCompleted: true,
      },
      {
        offsetDays: -3,
        title: "Outline talk slides for team demo",
        isTopPriority: true,
        category: "work",
        estimatedMins: 60,
        isCompleted: true,
      },
      {
        offsetDays: -3,
        title: "Call dentist to confirm appointment",
        isTopPriority: false,
        category: "errand",
        estimatedMins: 10,
        isCompleted: true,
      },
      {
        offsetDays: -4,
        title: "Audit API latency outliers",
        isTopPriority: true,
        category: "work",
        estimatedMins: 45,
        isCompleted: true,
      },
      {
        offsetDays: -4,
        title: "Read chapter 4 of The Design of Everyday Things",
        isTopPriority: false,
        category: "study",
        estimatedMins: 30,
        isCompleted: true,
      },
      {
        offsetDays: -5,
        title: "Clean desk and sort charging cables",
        isTopPriority: false,
        category: "personal",
        estimatedMins: 20,
        isCompleted: true,
      },
      {
        offsetDays: -6,
        title: "Sprint planning prep doc",
        isTopPriority: true,
        category: "work",
        estimatedMins: 35,
        isCompleted: true,
      },
      {
        offsetDays: -7,
        title: "Long Sunday run in the park",
        isTopPriority: true,
        category: "health",
        estimatedMins: 45,
        isCompleted: true,
      },
      {
        offsetDays: -9,
        title: "Pair with Alex on auth flow",
        isTopPriority: true,
        category: "work",
        estimatedMins: 50,
        isCompleted: true,
      },
      {
        offsetDays: -11,
        title: "Pay utility bills & archive receipts",
        isTopPriority: false,
        category: "errand",
        estimatedMins: 15,
        isCompleted: true,
      },
      {
        offsetDays: -12,
        title: "Refactor date formatting helpers",
        isTopPriority: true,
        category: "work",
        estimatedMins: 40,
        isCompleted: true,
      },
      {
        offsetDays: -15,
        title: "Backup photos drive",
        isTopPriority: false,
        category: "personal",
        estimatedMins: 30,
        isCompleted: true,
      }
    );
  }

  const habits: SeedHabitSpec[] = [
    {
      title: "Morning sunlight walk",
      color: "#059669",
      targetDaysPerWeek: 6,
      loggedOffsets: [0, 1, 2, 3, 4, 5, 7, 8, 9, 10, 11, 13, 14, 15, 16],
    },
    {
      title: "Read 20 pages",
      color: "#2563EB",
      targetDaysPerWeek: 7,
      loggedOffsets: [1, 2, 3, 4, 6, 7, 8, 9, 10, 12, 13, 14, 15, 18, 19, 20],
    },
    {
      title: "90-min deep work block",
      color: "#0D9488",
      targetDaysPerWeek: 5,
      loggedOffsets: [0, 1, 2, 3, 5, 6, 8, 9, 12, 13, 16],
    },
    {
      title: "Hydrate 2.5L",
      color: "#D97706",
      targetDaysPerWeek: 7,
      loggedOffsets: [1, 2, 3, 4, 5, 6, 7, 8, 10, 11, 12, 13, 14],
    },
  ];

  const inboxItems: SeedInboxSpec[] = [
    {
      type: "note",
      content: "Ask Maya for the sourdough starter feeding ratio before weekend bake.",
      hoursAgo: 2,
    },
    {
      type: "link",
      content: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/DateTimeFormat",
      hoursAgo: 6,
    },
    {
      type: "idea",
      content: "Create a Sunday 10-minute reset checklist template for busy sprint weeks.",
      hoursAgo: 20,
    },
  ];

  const reviews: SeedReviewSpec[] = includeHistory
    ? [
        {
          offsetDays: -1,
          mood: "good",
          wins: "Finally closed the analytics export bug and kept meetings compact.",
          blockers: "Slipped into Slack mid-afternoon before finishing copy review.",
          tomorrowNote: "Start with the Q1 roadmap memo before checking messages.",
        },
        {
          offsetDays: -2,
          mood: "great",
          wins: "Deep work block felt effortless; got meal prep done before 7 PM.",
          blockers: "None today — pacing felt sustainable.",
          tomorrowNote: "Ship the bug fix early so the afternoon stays open.",
        },
        {
          offsetDays: -3,
          mood: "okay",
          wins: "Demo outline is clear and concise.",
          blockers: "Context switching slowed down the morning block.",
          tomorrowNote: "Silence notifications for the first 90 minutes.",
        },
        {
          offsetDays: -5,
          mood: "good",
          wins: "Reset the desk setup and took a full screen-free evening.",
          blockers: "Slept a bit late on Friday night.",
          tomorrowNote: "Aim for lights out by 11 PM.",
        },
        {
          offsetDays: -7,
          mood: "great",
          wins: "Peaceful long run and planned a realistic week ahead.",
          blockers: "Slightly sore calves afterward.",
          tomorrowNote: "Light mobility stretch on Monday morning.",
        },
        {
          offsetDays: -10,
          mood: "tired",
          wins: "Kept the streak alive on reading even after a long day.",
          blockers: "Back-to-back reviews drained energy.",
          tomorrowNote: "Trim tomorrow to just 3 clear priorities.",
        },
      ]
    : [];

  withTransaction((db) => {
    const insertTask = db.prepare(`
      INSERT INTO tasks (
        id, userId, title, notes, scheduledDate, isTopPriority,
        category, estimatedMins, isCompleted, completedAt, sortOrder,
        createdAt, updatedAt
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const dateOrderMap = new Map<string, number>();
    for (const t of tasks) {
      const dateKey = addDays(today, t.offsetDays);
      const sortOrder = dateOrderMap.get(dateKey) ?? 0;
      dateOrderMap.set(dateKey, sortOrder + 1);
      const completedAt = t.isCompleted ? nowIso : null;
      insertTask.run(
        newId(),
        userId,
        t.title,
        t.notes ?? "",
        dateKey,
        t.isTopPriority ? 1 : 0,
        t.category,
        t.estimatedMins ?? null,
        t.isCompleted ? 1 : 0,
        completedAt,
        sortOrder,
        nowIso,
        nowIso
      );
    }

    const insertHabit = db.prepare(`
      INSERT INTO habits (id, userId, title, color, targetDaysPerWeek, isArchived, createdAt)
      VALUES (?, ?, ?, ?, ?, 0, ?)
    `);
    const insertHabitLog = db.prepare(`
      INSERT OR IGNORE INTO habit_logs (id, habitId, userId, loggedDate, createdAt)
      VALUES (?, ?, ?, ?, ?)
    `);

    const habitCreatedAt = new Date(
      Date.now() - 28 * 86_400_000
    ).toISOString();

    for (const h of habits) {
      const habitId = newId();
      insertHabit.run(
        habitId,
        userId,
        h.title,
        h.color,
        h.targetDaysPerWeek,
        habitCreatedAt
      );
      if (includeHistory) {
        for (const offset of h.loggedOffsets) {
          insertHabitLog.run(
            newId(),
            habitId,
            userId,
            addDays(today, -offset),
            nowIso
          );
        }
      } else if (h.loggedOffsets.includes(0)) {
        insertHabitLog.run(newId(), habitId, userId, today, nowIso);
      }
    }

    const insertInbox = db.prepare(`
      INSERT INTO inbox_items (id, userId, content, type, isArchived, createdAt)
      VALUES (?, ?, ?, ?, 0, ?)
    `);
    for (const item of inboxItems) {
      const createdAt = new Date(
        Date.now() - item.hoursAgo * 3_600_000
      ).toISOString();
      insertInbox.run(newId(), userId, item.content, item.type, createdAt);
    }

    const insertReview = db.prepare(`
      INSERT OR IGNORE INTO daily_reviews (
        id, userId, reviewDate, mood, wins, blockers, tomorrowNote, createdAt
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const r of reviews) {
      insertReview.run(
        newId(),
        userId,
        addDays(today, r.offsetDays),
        r.mood,
        r.wins,
        r.blockers,
        r.tomorrowNote,
        nowIso
      );
    }
  });
}

export function ensureDemoUser(preferredTimezone?: string): {
  id: string;
  email: string;
  name: string;
  timezone: string;
} {
  const db = getDb();
  const tz = resolveTimezone(preferredTimezone || "UTC");

  const existing = db
    .prepare(
      "SELECT id, email, name, timezone FROM users WHERE email = ? LIMIT 1"
    )
    .get(DEMO_EMAIL) as
    | { id: string; email: string; name: string; timezone: string }
    | undefined;

  if (existing) {
    return existing;
  }

  const userId = newId();
  const nowIso = new Date().toISOString();
  const passwordHash = hashPassword(DEMO_PASSWORD);

  db.prepare(`
    INSERT INTO users (
      id, name, email, passwordHash, googleId, avatarUrl,
      dailyTaskLimit, timezone, isDemo, createdAt
    ) VALUES (?, ?, ?, ?, NULL, NULL, 3, ?, 1, ?)
  `).run(userId, DEMO_NAME, DEMO_EMAIL, passwordHash, tz, nowIso);

  seedSampleDataForUser(userId, tz, { includeHistory: true });

  return {
    id: userId,
    email: DEMO_EMAIL,
    name: DEMO_NAME,
    timezone: tz,
  };
}
