const DATE_KEY_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const MS_PER_DAY = 86_400_000;

export function isValidTimezone(timezone: string): boolean {
  if (!timezone || typeof timezone !== "string") return false;
  try {
    Intl.DateTimeFormat(undefined, { timeZone: timezone });
    return true;
  } catch {
    return false;
  }
}

export function resolveTimezone(timezone?: string | null): string {
  if (timezone && isValidTimezone(timezone)) {
    return timezone;
  }
  return "UTC";
}

function parseDateKeyParts(dateKey: string): {
  year: number;
  month: number;
  day: number;
} {
  if (!DATE_KEY_REGEX.test(dateKey)) {
    throw new Error(`Invalid date key format: "${dateKey}"`);
  }
  const year = Number(dateKey.slice(0, 4));
  const month = Number(dateKey.slice(5, 7));
  const day = Number(dateKey.slice(8, 10));
  return { year, month, day };
}

export function isValidDateKey(value: unknown): value is string {
  if (typeof value !== "string" || !DATE_KEY_REGEX.test(value)) {
    return false;
  }
  const { year, month, day } = parseDateKeyParts(value);
  if (month < 1 || month > 12 || day < 1 || day > 31) {
    return false;
  }
  const check = new Date(Date.UTC(year, month - 1, day));
  return (
    check.getUTCFullYear() === year &&
    check.getUTCMonth() === month - 1 &&
    check.getUTCDate() === day
  );
}

function dateKeyToUtcMs(dateKey: string): number {
  const { year, month, day } = parseDateKeyParts(dateKey);
  return Date.UTC(year, month - 1, day);
}

function utcMsToDateKey(utcMs: number): string {
  const d = new Date(utcMs);
  const year = d.getUTCFullYear();
  const month = String(d.getUTCMonth() + 1).padStart(2, "0");
  const day = String(d.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function getTodayInTimezone(
  timezone: string,
  now: Date = new Date()
): string {
  const tz = resolveTimezone(timezone);
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: tz,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);

  const year = parts.find((p) => p.type === "year")?.value ?? "1970";
  const month = parts.find((p) => p.type === "month")?.value ?? "01";
  const day = parts.find((p) => p.type === "day")?.value ?? "01";
  return `${year}-${month}-${day}`;
}

export function getCurrentHourInTimezone(
  timezone: string,
  now: Date = new Date()
): number {
  const tz = resolveTimezone(timezone);
  const hourStr = new Intl.DateTimeFormat("en-US", {
    timeZone: tz,
    hour: "2-digit",
    hour12: false,
  }).format(now);
  const parsed = Number.parseInt(hourStr, 10);
  return Number.isNaN(parsed) ? 12 : parsed % 24;
}

export function getGreetingForHour(hour: number): string {
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

export function addDays(dateKey: string, deltaDays: number): string {
  return utcMsToDateKey(dateKeyToUtcMs(dateKey) + deltaDays * MS_PER_DAY);
}

export function diffDays(fromDateKey: string, toDateKey: string): number {
  return Math.round(
    (dateKeyToUtcMs(toDateKey) - dateKeyToUtcMs(fromDateKey)) / MS_PER_DAY
  );
}

export function getDateRange(endDateKey: string, count: number): string[] {
  if (count <= 0) return [];
  const start = addDays(endDateKey, -(count - 1));
  const result: string[] = [];
  for (let i = 0; i < count; i += 1) {
    result.push(addDays(start, i));
  }
  return result;
}

/** 0 = Sunday, 1 = Monday, ..., 6 = Saturday */
export function getDayOfWeek(dateKey: string): number {
  return new Date(dateKeyToUtcMs(dateKey)).getUTCDay();
}

export function getWeekStartMonday(dateKey: string): string {
  const dow = getDayOfWeek(dateKey); // 0 Sun..6 Sat
  const offset = dow === 0 ? -6 : 1 - dow;
  return addDays(dateKey, offset);
}

export function formatLongDate(dateKey: string): string {
  return new Intl.DateTimeFormat("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    timeZone: "UTC",
  }).format(new Date(dateKeyToUtcMs(dateKey)));
}

export function formatDayTitle(dateKey: string, todayKey: string): string {
  const delta = diffDays(todayKey, dateKey);
  if (delta === 0) return "Today";
  if (delta === -1) return "Yesterday";
  if (delta === 1) return "Tomorrow";
  return new Intl.DateTimeFormat("en-US", {
    weekday: "long",
    timeZone: "UTC",
  }).format(new Date(dateKeyToUtcMs(dateKey)));
}

export function formatShortDate(dateKey: string): string {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  }).format(new Date(dateKeyToUtcMs(dateKey)));
}

export function formatWeekdayShort(dateKey: string): string {
  return new Intl.DateTimeFormat("en-US", {
    weekday: "short",
    timeZone: "UTC",
  })
    .format(new Date(dateKeyToUtcMs(dateKey)))
    .slice(0, 2);
}

export function formatMonthDayLabel(dateKey: string): string {
  return new Intl.DateTimeFormat("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(dateKeyToUtcMs(dateKey)));
}

export function formatTimestampTime(
  isoString: string,
  timezone: string
): string {
  try {
    return new Intl.DateTimeFormat("en-US", {
      timeZone: resolveTimezone(timezone),
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
    }).format(new Date(isoString));
  } catch {
    return isoString.slice(0, 16);
  }
}

export const COMMON_TIMEZONES = [
  "UTC",
  "America/New_York",
  "America/Chicago",
  "America/Denver",
  "America/Los_Angeles",
  "America/Toronto",
  "America/Sao_Paulo",
  "Europe/London",
  "Europe/Paris",
  "Europe/Berlin",
  "Europe/Amsterdam",
  "Europe/Stockholm",
  "Africa/Johannesburg",
  "Asia/Dubai",
  "Asia/Kolkata",
  "Asia/Bangkok",
  "Asia/Singapore",
  "Asia/Hong_Kong",
  "Asia/Tokyo",
  "Asia/Seoul",
  "Australia/Sydney",
  "Pacific/Auckland",
] as const;

export function getTimezoneLabel(tz: string): string {
  return tz.replace(/_/g, " ");
}
