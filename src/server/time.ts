import { isValidTimeZone } from "@/lib/format";

export interface NowDescription {
  timeZone: string;
  /** UTC offset such as "-08:00". */
  offset: string;
  /** Local wall-clock time with offset, e.g. 2026-12-08T13:05:00-08:00. */
  localIso: string;
  weekday: string;
}

/** Describe "now" in a timezone so a model can resolve phrases like "tomorrow at 5pm". */
export function describeNow(timeZone: string, now = new Date()): NowDescription {
  const tz = isValidTimeZone(timeZone) ? timeZone : "UTC";
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: tz,
    hourCycle: "h23",
    weekday: "long",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    timeZoneName: "longOffset",
  }).formatToParts(now);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  // "GMT-08:00" -> "-08:00"; plain "GMT" means UTC.
  const offset = get("timeZoneName").replace("GMT", "") || "+00:00";
  const local = `${get("year")}-${get("month")}-${get("day")}T${get("hour")}:${get("minute")}:${get("second")}`;
  return { timeZone: tz, offset, localIso: `${local}${offset}`, weekday: get("weekday") };
}

/** Parse a model-produced ISO timestamp. Returns null for empty or invalid input. */
export function parseIso(value: string | null | undefined): Date | null {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}
