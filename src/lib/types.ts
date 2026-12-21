export const TASK_CATEGORIES = [
  "work",
  "personal",
  "study",
  "health",
  "errand",
] as const;
export type TaskCategory = (typeof TASK_CATEGORIES)[number];

export const INBOX_ITEM_TYPES = ["note", "link", "idea"] as const;
export type InboxItemType = (typeof INBOX_ITEM_TYPES)[number];

export const REVIEW_MOODS = [
  "great",
  "good",
  "okay",
  "tired",
  "stressed",
] as const;
export type ReviewMood = (typeof REVIEW_MOODS)[number];

export const HABIT_COLORS = [
  { id: "emerald", hex: "#059669", label: "Emerald" },
  { id: "blue", hex: "#2563EB", label: "Cobalt" },
  { id: "teal", hex: "#0D9488", label: "Teal" },
  { id: "amber", hex: "#D97706", label: "Amber" },
  { id: "rose", hex: "#E11D48", label: "Rose" },
  { id: "slate", hex: "#475569", label: "Slate" },
  { id: "violet", hex: "#7C3AED", label: "Violet" },
] as const;

export interface SafeUser {
  id: string;
  name: string;
  email: string;
  avatarUrl: string | null;
  hasPassword: boolean;
  hasGoogle: boolean;
  dailyTaskLimit: number;
  timezone: string;
  isDemo: boolean;
  createdAt: string;
}

export interface TaskRecord {
  id: string;
  userId: string;
  title: string;
  notes: string;
  scheduledDate: string;
  isTopPriority: boolean;
  category: TaskCategory;
  estimatedMins: number | null;
  isCompleted: boolean;
  completedAt: string | null;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

export interface InboxItemRecord {
  id: string;
  userId: string;
  content: string;
  type: InboxItemType;
  isArchived: boolean;
  createdAt: string;
}

export interface HabitRecord {
  id: string;
  userId: string;
  title: string;
  color: string;
  targetDaysPerWeek: number;
  isArchived: boolean;
  createdAt: string;
}

export interface HabitLogRecord {
  id: string;
  habitId: string;
  userId: string;
  loggedDate: string;
  createdAt: string;
}

export interface HabitDayEntry {
  date: string;
  completed: boolean;
}

export interface HabitWithStats extends HabitRecord {
  currentStreak: number;
  bestStreak: number;
  completedOnDate: boolean;
  weeklyCompleted: number;
  loggedCount30d: number;
  targetCount30d: number;
  completionRate30d: number;
  last7Days: HabitDayEntry[];
  last30Days: HabitDayEntry[];
}

export interface DailyReviewRecord {
  id: string;
  userId: string;
  reviewDate: string;
  mood: ReviewMood;
  wins: string;
  blockers: string;
  tomorrowNote: string;
  createdAt: string;
}

export interface HistoryDaySummary {
  date: string;
  tasksTotal: number;
  tasksCompleted: number;
  habitsCompleted: number;
  habitsActive: number;
  mood: ReviewMood | null;
  hasReview: boolean;
  review: DailyReviewRecord | null;
  tasks: TaskRecord[];
  completedHabitIds: string[];
}

export interface HistoryResponse {
  todayKey: string;
  rangeStart: string;
  rangeEnd: string;
  totals: {
    tasksFinished: number;
    tasksTotal: number;
    habitCheckoffs: number;
    habitPossible: number;
    habitCompletionRate: number;
    reviewsLogged: number;
    averageMoodScore: number | null;
  };
  habits: {
    id: string;
    title: string;
    color: string;
    targetDaysPerWeek: number;
    isArchived: boolean;
  }[];
  days: HistoryDaySummary[];
}

export const CATEGORY_META: Record<
  TaskCategory,
  { label: string; dotClass: string; badgeClass: string }
> = {
  work: {
    label: "Work",
    dotClass: "bg-blue-500",
    badgeClass:
      "bg-blue-50 text-blue-700 border-blue-200/70 dark:bg-blue-500/10 dark:text-blue-300 dark:border-blue-500/20",
  },
  personal: {
    label: "Personal",
    dotClass: "bg-emerald-500",
    badgeClass:
      "bg-emerald-50 text-emerald-700 border-emerald-200/70 dark:bg-emerald-500/10 dark:text-emerald-300 dark:border-emerald-500/20",
  },
  study: {
    label: "Study",
    dotClass: "bg-amber-500",
    badgeClass:
      "bg-amber-50 text-amber-700 border-amber-200/70 dark:bg-amber-500/10 dark:text-amber-300 dark:border-amber-500/20",
  },
  health: {
    label: "Health",
    dotClass: "bg-rose-500",
    badgeClass:
      "bg-rose-50 text-rose-700 border-rose-200/70 dark:bg-rose-500/10 dark:text-rose-300 dark:border-rose-500/20",
  },
  errand: {
    label: "Errand",
    dotClass: "bg-slate-500",
    badgeClass:
      "bg-slate-100 text-slate-700 border-slate-200/80 dark:bg-zinc-800 dark:text-zinc-300 dark:border-zinc-700",
  },
};

export const MOOD_META: Record<
  ReviewMood,
  { label: string; score: number; emoji: string; colorClass: string }
> = {
  great: {
    label: "Great",
    score: 5,
    emoji: "😊",
    colorClass:
      "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30",
  },
  good: {
    label: "Good",
    score: 4,
    emoji: "🙂",
    colorClass:
      "bg-teal-50 text-teal-700 border-teal-200 dark:bg-teal-500/15 dark:text-teal-300 dark:border-teal-500/30",
  },
  okay: {
    label: "Okay",
    score: 3,
    emoji: "😐",
    colorClass:
      "bg-stone-100 text-stone-700 border-stone-200 dark:bg-zinc-800 dark:text-zinc-300 dark:border-zinc-700",
  },
  tired: {
    label: "Tired",
    score: 2,
    emoji: "😴",
    colorClass:
      "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30",
  },
  stressed: {
    label: "Stressed",
    score: 1,
    emoji: "😣",
    colorClass:
      "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/30",
  },
};
