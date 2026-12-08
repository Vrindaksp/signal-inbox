import { isValidTimeZone, senderName } from "./format";
import type { DashboardData } from "./types";

/** A calendar date with no timezone attached, "2026-12-08". All date maths below works on these. */
export type DayKey = string;

export type CalKind = "deadline" | "reminder" | "todo";

export interface CalEntry {
  id: string;
  kind: CalKind;
  title: string;
  /** The instant it is due, in ms since the epoch. */
  at: number;
  /** A deadline or to-do whose time has passed. (A past reminder is just in the past.) */
  overdue: boolean;
  /** Who it came from, for deadlines found in email. */
  from: string | null;
}

/** An entry placed on a day column: which lane it sits in when several overlap. */
export interface Placed extends CalEntry {
  minutes: number;
  lane: number;
  lanes: number;
}

/** Minutes an entry occupies on the grid. Reminders are 30 minutes on Google Calendar; the grid shows a little more so the title fits. */
export const VISUAL_MINUTES = 45;

// ── Timezone: where an instant falls on the calendar ─────────────────────

const formatters = new Map<string, Intl.DateTimeFormat>();

function formatterFor(timeZone: string): Intl.DateTimeFormat {
  let f = formatters.get(timeZone);
  if (!f) {
    f = new Intl.DateTimeFormat("en-US", {
      timeZone,
      hourCycle: "h23",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    });
    formatters.set(timeZone, f);
  }
  return f;
}

/** The profile's timezone if it is valid, else the browser's. */
export function usableZone(timeZone: string | undefined): string {
  return timeZone && isValidTimeZone(timeZone) ? timeZone : Intl.DateTimeFormat().resolvedOptions().timeZone;
}

/** Which day, and how many minutes after local midnight, an instant is in a timezone. */
export function zoned(ms: number, timeZone: string): { day: DayKey; minutes: number } {
  const parts = formatterFor(timeZone).formatToParts(new Date(ms));
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "00";
  return {
    day: `${get("year")}-${get("month")}-${get("day")}`,
    minutes: Number(get("hour")) * 60 + Number(get("minute")),
  };
}

// ── Civil-date arithmetic (no timezone involved) ─────────────────────────

const DAY_MS = 86_400_000;
const civil = (key: DayKey) => {
  const [y, m, d] = key.split("-").map(Number);
  return Date.UTC(y, m - 1, d);
};
const toKey = (ms: number): DayKey => new Date(ms).toISOString().slice(0, 10);

export const addDays = (key: DayKey, n: number): DayKey => toKey(civil(key) + n * DAY_MS);
/** 0 = Sunday. */
export const weekdayOf = (key: DayKey): number => new Date(civil(key)).getUTCDay();
export const startOfWeek = (key: DayKey): DayKey => addDays(key, -weekdayOf(key));
export const sameMonth = (a: DayKey, b: DayKey): boolean => a.slice(0, 7) === b.slice(0, 7);

export function addMonths(key: DayKey, n: number): DayKey {
  const [y, m] = key.split("-").map(Number);
  return toKey(Date.UTC(y, m - 1 + n, 1));
}

/** Every day shown for the month containing `key`: whole weeks, Sunday first. */
export function monthGrid(key: DayKey): DayKey[] {
  const first = `${key.slice(0, 7)}-01`;
  const [y, m] = key.split("-").map(Number);
  const length = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const weeks = Math.ceil((weekdayOf(first) + length) / 7);
  const start = startOfWeek(first);
  return Array.from({ length: weeks * 7 }, (_, i) => addDays(start, i));
}

/** Format a day with Intl options (formatted as UTC, so the date never shifts). */
export function labelDay(key: DayKey, options: Intl.DateTimeFormatOptions): string {
  return new Intl.DateTimeFormat("en-US", { ...options, timeZone: "UTC" }).format(new Date(civil(key)));
}

// ── What goes on the calendar ────────────────────────────────────────────

/**
 * Detected deadlines, open to-dos with a date, and reminders. A deadline that was added to Google
 * Calendar also created a reminder with the same title and time; only the deadline is kept so
 * nothing appears twice.
 */
export function buildEntries(data: DashboardData, now: number): CalEntry[] {
  const dated = [...data.deadlines, ...data.todos.filter((t) => t.status === "todo")].filter(
    (item) => item.dueAt && !Number.isNaN(new Date(item.dueAt).getTime()),
  );
  const mirrored = new Set(
    dated.filter((i) => i.onCalendar).map((i) => `${i.title}|${new Date(i.dueAt!).getTime()}`),
  );
  const deadlineIds = new Set(data.deadlines.map((d) => d.id));

  const entries: CalEntry[] = dated.map((item) => {
    const at = new Date(item.dueAt!).getTime();
    return {
      id: item.id,
      kind: deadlineIds.has(item.id) ? "deadline" : "todo",
      title: item.title,
      at,
      overdue: at < now,
      from: item.sourceFrom ? senderName(item.sourceFrom) : null,
    };
  });
  for (const r of data.reminders) {
    const at = new Date(r.remindAt).getTime();
    if (Number.isNaN(at) || mirrored.has(`${r.title}|${at}`)) continue;
    entries.push({ id: r.id, kind: "reminder", title: r.title, at, overdue: false, from: null });
  }
  return entries.sort((a, b) => a.at - b.at);
}

/** Entries on one day, each with a lane so overlapping ones sit side by side. */
export function layoutDay(entries: CalEntry[], day: DayKey, timeZone: string): Placed[] {
  const today = entries
    .map((e) => ({ e, z: zoned(e.at, timeZone) }))
    .filter(({ z }) => z.day === day)
    .sort((a, b) => a.z.minutes - b.z.minutes);

  const placed: Placed[] = [];
  let cluster: Placed[] = [];
  let clusterEnd = -1;
  const flush = () => {
    const lanes = cluster.reduce((max, p) => Math.max(max, p.lane + 1), 1);
    for (const p of cluster) p.lanes = lanes;
    placed.push(...cluster);
    cluster = [];
  };

  for (const { e, z } of today) {
    if (cluster.length > 0 && z.minutes >= clusterEnd) flush();
    // First lane whose last entry has ended.
    const laneEnds: number[] = [];
    for (const p of cluster) laneEnds[p.lane] = Math.max(laneEnds[p.lane] ?? 0, p.minutes + VISUAL_MINUTES);
    let lane = laneEnds.findIndex((end) => end <= z.minutes);
    if (lane === -1) lane = laneEnds.length;
    cluster.push({ ...e, minutes: z.minutes, lane, lanes: 1 });
    clusterEnd = Math.max(clusterEnd, z.minutes + VISUAL_MINUTES);
  }
  flush();
  return placed;
}
