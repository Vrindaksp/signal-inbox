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

/** True when the text names a time of day ("5pm", "17:30", "noon", "end of day", "tomorrow morning"). */
export function mentionsTimeOfDay(text: string): boolean {
  return /\b\d{1,2}(?::\d{2})?\s?(?:a\.?m\.?|p\.?m\.?)(?!\w)|\b(?:[01]?\d|2[0-3]):[0-5]\d\b|\b(?:noon|midnight|midday|eod|cob|end of (?:the )?day|close of business|morning|afternoon|evening|tonight)\b/i.test(
    text,
  );
}

/** Milliseconds a timezone is ahead of UTC at a given instant. */
function offsetMs(timeZone: string, at: Date): number {
  const match = /^([+-])(\d{2}):(\d{2})$/.exec(describeNow(timeZone, at).offset);
  if (!match) return 0;
  const minutes = Number(match[2]) * 60 + Number(match[3]);
  return (match[1] === "-" ? -1 : 1) * minutes * 60_000;
}

/**
 * Gemini is asked to use 17:00 when an email gives a date but no time, and it sometimes invents
 * one anyway (for example "tomorrow" becoming tomorrow at the current clock time). Code enforces
 * the rule: if none of the email text names a time of day, move the deadline to `hour`:00 local
 * time on the same local date.
 */
export function defaultTimeIfUnstated(due: Date, texts: string[], timeZone: string, hour = 17): Date {
  if (texts.some(mentionsTimeOfDay)) return due;
  const tz = isValidTimeZone(timeZone) ? timeZone : "UTC";
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" })
    .formatToParts(due)
    .reduce<Record<string, number>>((acc, p) => (p.type === "literal" ? acc : { ...acc, [p.type]: Number(p.value) }), {});
  const wall = Date.UTC(parts.year, parts.month - 1, parts.day, hour, 0, 0);
  // Two passes so a daylight-saving change between the guess and the answer is accounted for.
  let result = new Date(wall - offsetMs(tz, new Date(wall)));
  result = new Date(wall - offsetMs(tz, result));
  return result;
}
