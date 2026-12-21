import { formatInTimeZone, toZonedTime } from "date-fns-tz";
import { addDays, differenceInCalendarDays, endOfMonth, parseISO, startOfMonth, startOfWeek, endOfWeek, format } from "date-fns";

export const DEFAULT_TIMEZONE = "Asia/Kolkata";

export function getSafeTimezone(tz?: string | null): string {
  if (!tz) return DEFAULT_TIMEZONE;
  try {
    Intl.DateTimeFormat(undefined, { timeZone: tz });
    return tz;
  } catch {
    return DEFAULT_TIMEZONE;
  }
}

/** Returns YYYY-MM-DD in the user's configured timezone. */
export function getTodayInTimezone(tz?: string | null, referenceDate = new Date()): string {
  return formatInTimeZone(referenceDate, getSafeTimezone(tz), "yyyy-MM-dd");
}

/** Returns HH:mm (24h) in the user's configured timezone. */
export function getCurrentTimeHHMMInTimezone(tz?: string | null, referenceDate = new Date()): string {
  return formatInTimeZone(referenceDate, getSafeTimezone(tz), "HH:mm");
}

/** Returns JS day of week (0=Sunday..6=Saturday) in the user's timezone. */
export function getDayOfWeekInTimezone(dateStr: string, tz?: string | null): number {
  const safeTz = getSafeTimezone(tz);
  const zoned = toZonedTime(parseISO(`${dateStr}T12:00:00Z`), safeTz);
  return zoned.getDay();
}

export function getGreetingInTimezone(tz?: string | null): string {
  const hhmm = getCurrentTimeHHMMInTimezone(tz);
  const hour = Number(hhmm.slice(0, 2));
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  if (hour < 21) return "Good evening";
  return "Good night";
}

export function formatTime12h(timeValue?: string | null): string {
  if (!timeValue) return "Anytime";
  const parts = timeValue.split(":");
  const h = Number(parts[0]);
  const m = Number(parts[1] ?? 0);
  if (Number.isNaN(h) || Number.isNaN(m)) return timeValue;
  const suffix = h >= 12 ? "PM" : "AM";
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${String(hour12).padStart(2, "0")}:${String(m).padStart(2, "0")} ${suffix}`;
}

export function normalizeTimeHHMM(timeValue?: string | null): string {
  if (!timeValue) return "";
  return timeValue.slice(0, 5);
}

export function timeToMinutes(timeValue?: string | null): number | null {
  if (!timeValue) return null;
  const parts = timeValue.split(":");
  const h = Number(parts[0]);
  const m = Number(parts[1] ?? 0);
  if (Number.isNaN(h) || Number.isNaN(m)) return null;
  return h * 60 + m;
}

export function minutesToTimeHHMM(totalMinutes: number): string {
  const normalized = ((totalMinutes % 1440) + 1440) % 1440;
  const h = Math.floor(normalized / 60);
  const m = normalized % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

export function addMinutesToTime(timeValue: string, deltaMinutes: number): string {
  const base = timeToMinutes(timeValue) ?? 0;
  return minutesToTimeHHMM(base + deltaMinutes);
}

export function addDaysToDateStr(dateStr: string, days: number): string {
  return format(addDays(parseISO(dateStr), days), "yyyy-MM-dd");
}

export function formatDateDisplay(dateStr: string, pattern = "EEE, d MMM yyyy"): string {
  try {
    return format(parseISO(dateStr), pattern);
  } catch {
    return dateStr;
  }
}

export function getMonthKey(dateStr?: string | null, tz?: string | null): string {
  const d = dateStr || getTodayInTimezone(tz);
  return d.slice(0, 7);
}

export function getMonthDateRange(monthKey: string): { start: string; end: string; label: string } {
  const parsed = parseISO(`${monthKey}-01`);
  return {
    start: format(startOfMonth(parsed), "yyyy-MM-dd"),
    end: format(endOfMonth(parsed), "yyyy-MM-dd"),
    label: format(parsed, "MMMM yyyy"),
  };
}

export function shiftMonthKey(monthKey: string, delta: number): string {
  const [y, m] = monthKey.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + delta, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

export function getWeekDateRange(dateStr: string): { start: string; end: string } {
  const d = parseISO(dateStr);
  return {
    start: format(startOfWeek(d, { weekStartsOn: 1 }), "yyyy-MM-dd"),
    end: format(endOfWeek(d, { weekStartsOn: 1 }), "yyyy-MM-dd"),
  };
}

export function getChallengeDayInfo(
  startDate: string,
  durationDays: number,
  todayStr: string
): {
  currentDay: number;
  remainingDays: number;
  isNotStarted: boolean;
  isEnded: boolean;
  progressPercent: number;
} {
  const diff = differenceInCalendarDays(parseISO(todayStr), parseISO(startDate));
  if (diff < 0) {
    return {
      currentDay: 0,
      remainingDays: durationDays,
      isNotStarted: true,
      isEnded: false,
      progressPercent: 0,
    };
  }
  const rawDay = diff + 1;
  const currentDay = Math.min(durationDays, rawDay);
  const remainingDays = Math.max(0, durationDays - currentDay);
  const isEnded = rawDay > durationDays;
  const progressPercent = Math.min(100, Math.round((currentDay / Math.max(1, durationDays)) * 100));
  return { currentDay, remainingDays, isNotStarted: false, isEnded, progressPercent };
}
