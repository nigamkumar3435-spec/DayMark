import { z } from "zod";
import { isValidDateKey, isValidTimezone } from "./dates";
import {
  INBOX_ITEM_TYPES,
  REVIEW_MOODS,
  TASK_CATEGORIES,
} from "./types";

export const dateKeySchema = z
  .string()
  .refine((val) => isValidDateKey(val), {
    message: "Date must be a valid YYYY-MM-DD value.",
  });

export const timezoneSchema = z
  .string()
  .trim()
  .min(1)
  .max(100)
  .refine((val) => isValidTimezone(val), {
    message: "Please select a valid IANA timezone.",
  });

export const registerSchema = z.object({
  name: z.string().trim().min(1, "Name is required.").max(80),
  email: z.string().trim().email("Enter a valid email address.").max(160),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters.")
    .max(128),
  timezone: z.string().optional(),
});

export const loginSchema = z.object({
  email: z.string().trim().email("Enter a valid email address.").max(160),
  password: z.string().min(1, "Password is required.").max(128),
});

export const createTaskSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "Task title is required.")
    .max(200, "Keep task titles under 200 characters."),
  notes: z.string().max(4000).optional().default(""),
  scheduledDate: dateKeySchema,
  isTopPriority: z.boolean().optional().default(false),
  category: z.enum(TASK_CATEGORIES).optional().default("work"),
  estimatedMins: z
    .number()
    .int()
    .min(1)
    .max(1440)
    .nullable()
    .optional()
    .default(null),
  allowOverLimit: z.boolean().optional().default(false),
});

export const updateTaskSchema = z.object({
  title: z.string().trim().min(1).max(200).optional(),
  notes: z.string().max(4000).optional(),
  scheduledDate: dateKeySchema.optional(),
  isTopPriority: z.boolean().optional(),
  category: z.enum(TASK_CATEGORIES).optional(),
  estimatedMins: z.number().int().min(1).max(1440).nullable().optional(),
  isCompleted: z.boolean().optional(),
  sortOrder: z.number().int().min(0).max(100000).optional(),
  allowOverLimit: z.boolean().optional(),
});

export const reorderTasksSchema = z.object({
  scheduledDate: dateKeySchema,
  orderedIds: z.array(z.string().min(1)).min(1).max(200),
});

export const carryForwardSchema = z.object({
  taskIds: z.array(z.string().min(1)).min(1).max(100),
  targetDate: dateKeySchema,
});

export const createInboxItemSchema = z.object({
  content: z
    .string()
    .trim()
    .min(1, "Capture something first.")
    .max(2000, "Keep inbox items under 2,000 characters."),
  type: z.enum(INBOX_ITEM_TYPES).optional().default("note"),
});

export const updateInboxItemSchema = z.object({
  content: z.string().trim().min(1).max(2000).optional(),
  type: z.enum(INBOX_ITEM_TYPES).optional(),
  isArchived: z.boolean().optional(),
});

export const convertInboxSchema = z.object({
  scheduledDate: dateKeySchema.optional(),
  isTopPriority: z.boolean().optional().default(false),
  category: z.enum(TASK_CATEGORIES).optional().default("work"),
  estimatedMins: z.number().int().min(1).max(1440).nullable().optional(),
});

export const hexColorSchema = z
  .string()
  .trim()
  .regex(/^#[0-9a-fA-F]{6}$/, "Color must be a valid 6-digit hex code.");

export const createHabitSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "Habit name is required.")
    .max(80, "Keep habit names under 80 characters."),
  color: hexColorSchema.optional().default("#059669"),
  targetDaysPerWeek: z.number().int().min(1).max(7).optional().default(7),
});

export const updateHabitSchema = z.object({
  title: z.string().trim().min(1).max(80).optional(),
  color: hexColorSchema.optional(),
  targetDaysPerWeek: z.number().int().min(1).max(7).optional(),
  isArchived: z.boolean().optional(),
});

export const toggleHabitSchema = z.object({
  date: dateKeySchema,
  completed: z.boolean().optional(),
});

export const upsertReviewSchema = z.object({
  reviewDate: dateKeySchema,
  mood: z.enum(REVIEW_MOODS),
  wins: z.string().max(2000).optional().default(""),
  blockers: z.string().max(2000).optional().default(""),
  tomorrowNote: z.string().max(2000).optional().default(""),
});

export const updateSettingsSchema = z.object({
  name: z.string().trim().min(1, "Name is required.").max(80).optional(),
  timezone: timezoneSchema.optional(),
  dailyTaskLimit: z.number().int().min(1).max(10).optional(),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, "Current password is required."),
  newPassword: z
    .string()
    .min(8, "New password must be at least 8 characters.")
    .max(128),
});
