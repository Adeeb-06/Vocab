const DHAKA_TIME_ZONE = "Asia/Dhaka";
const DHAKA_OFFSET_MS = 6 * 60 * 60 * 1000;

export function getDhakaDateKey(date: Date): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: DHAKA_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const value = (type: string) => parts.find((part) => part.type === type)?.value ?? "";
  return `${value("year")}-${value("month")}-${value("day")}`;
}

export function addDhakaCalendarDays(date: Date, days: number): Date {
  const [year, month, day] = getDhakaDateKey(date).split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day + days) - DHAKA_OFFSET_MS);
}

export function isDueOnDhakaDate(nextReviewAt: Date, now: Date): boolean {
  return getDhakaDateKey(nextReviewAt) <= getDhakaDateKey(now);
}
