export const MANILA_TZ = "Asia/Manila";

export function formatManilaDate(date: Date | string): string {
  return new Intl.DateTimeFormat("en-US", {
    timeZone: MANILA_TZ,
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(new Date(date));
}

export function formatManilaTime(date: Date | string): string {
  return new Intl.DateTimeFormat("en-US", {
    timeZone: MANILA_TZ,
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(new Date(date));
}

export function formatManilaDateTime(date: Date | string): string {
  return `${formatManilaDate(date)}, ${formatManilaTime(date)} PHT`;
}

export function getManilaMonthDay(date: Date | string): {
  month: string;
  day: string;
} {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: MANILA_TZ,
    month: "short",
    day: "2-digit",
  }).formatToParts(new Date(date));
  return {
    month: (parts.find((p) => p.type === "month")?.value ?? "").toUpperCase(),
    day: parts.find((p) => p.type === "day")?.value ?? "",
  };
}

export function getManilaDateKey(date: Date | string): string {
  // Returns YYYY-MM-DD in Asia/Manila
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: MANILA_TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(date));
}

export function getManilaTime24(date: Date | string): string {
  // Returns HH:MM in 24-hour format in Asia/Manila (for HTML <input type="time">)
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: MANILA_TZ,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(new Date(date));
  const h = parts.find((p) => p.type === "hour")?.value ?? "00";
  const m = parts.find((p) => p.type === "minute")?.value ?? "00";
  return `${h === "24" ? "00" : h}:${m}`;
}

export function isEventDayInManila(startsAt: Date | string, endsAt: Date | string, now = new Date()): boolean {
  const todayKey = getManilaDateKey(now);
  const startKey = getManilaDateKey(startsAt);
  const endKey = getManilaDateKey(endsAt);
  return todayKey >= startKey && todayKey <= endKey;
}

export function isEventEnded(endsAt: Date | string, now = new Date()): boolean {
  return now.getTime() > new Date(endsAt).getTime();
}

export function isEventStarted(startsAt: Date | string, now = new Date()): boolean {
  return now.getTime() >= new Date(startsAt).getTime();
}

/**
 * Converts a YYYY-MM-DD date string and HH:MM (24h) time string in Asia/Manila (UTC+8)
 * into a standard JS Date object.
 */
export function parseManilaDateTime(dateStr: string, timeStr: string): Date {
  const [year, month, day] = dateStr.split("-").map(Number);
  const [hour, minute] = timeStr.split(":").map(Number);
  if (
    !year ||
    !month ||
    !day ||
    Number.isNaN(hour) ||
    Number.isNaN(minute)
  ) {
    throw new Error("Invalid date or time format");
  }
  // Asia/Manila is fixed UTC+8 (no DST)
  return new Date(Date.UTC(year, month - 1, day, hour - 8, minute, 0, 0));
}
