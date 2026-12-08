// The daily voice overview, in plain functions: which day it last opened, how a calendar event is
// said aloud, and how a list of names is joined into a sentence. Pure and free of Node-only
// imports, so the browser and the server share them and they can be tested without either.

/** localStorage key holding the day (YYYY-MM-DD, the browser's own) the overview last opened. */
export const OVERVIEW_DAY_KEY = "si-overview-day";

/** "2026-12-08" for an instant, in a time zone (the browser's own when none is given). */
export function dayKey(at: Date, timeZone?: string): string {
  const parts = new Intl.DateTimeFormat("en-US", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    ...(timeZone ? { timeZone } : {}),
  }).formatToParts(at);
  const part = (type: string) => parts.find((p) => p.type === type)?.value ?? "00";
  return `${part("year")}-${part("month")}-${part("day")}`;
}

/** Open it by itself when it has not opened yet today. `lastShown` is the stored value, or null. */
export function overviewDue(lastShown: string | null, today: string): boolean {
  return lastShown !== today;
}

/** An event on the user's calendar: its title and when, nothing else. */
export interface CalendarEvent {
  title: string;
  /** An ISO instant for a timed event, or "YYYY-MM-DD" for an all-day one. */
  start: string;
  /** The same shapes. For an all-day event this is the day after it ends, as Google gives it. */
  end: string;
  allDay: boolean;
}

/** "Wed" would be ambiguous in speech, so a day further away than tomorrow is its full name. */
function weekdayName(key: string): string {
  return new Intl.DateTimeFormat("en-US", { weekday: "long", timeZone: "UTC" }).format(new Date(`${key}T12:00:00Z`));
}

function nextDay(key: string): string {
  const d = new Date(`${key}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}

function dayWord(key: string, today: string): string {
  if (key === today) return "today";
  if (key === nextDay(today)) return "tomorrow";
  return weekdayName(key);
}

/** "3 PM", "9:30 AM": the way a person says a time. */
export function spokenTime(at: Date, timeZone: string): string {
  const text = new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit", timeZone }).format(at);
  return text.replace(/[  ]/g, " ").replace(":00 ", " ");
}

export interface SpokenEvent {
  title: string;
  /** "today at 3 PM", "tomorrow at 9:30 AM", "now, until 4 PM", "all day tomorrow". */
  when: string;
}

export function describeEvent(event: CalendarEvent, now: Date, timeZone: string): SpokenEvent {
  const today = dayKey(now, timeZone);
  if (event.allDay) {
    // Google's all-day end date is exclusive, so an event over today has start <= today < end.
    const runningToday = event.start <= today && today < event.end;
    return { title: event.title, when: `all day ${runningToday ? "today" : dayWord(event.start, today)}` };
  }
  const start = new Date(event.start);
  const end = new Date(event.end);
  if (start.getTime() <= now.getTime()) return { title: event.title, when: `now, until ${spokenTime(end, timeZone)}` };
  return { title: event.title, when: `${dayWord(dayKey(start, timeZone), today)} at ${spokenTime(start, timeZone)}` };
}

/**
 * Google Calendar also holds the events this app made from reminders. Those are already said as
 * reminders, so an event with a reminder's title that starts within a minute of it is left out.
 */
export function mirrorsReminder(event: CalendarEvent, reminders: { title: string; remindAt: string }[]): boolean {
  if (event.allDay) return false;
  const start = Date.parse(event.start);
  return reminders.some((r) => r.title.trim() === event.title.trim() && Math.abs(Date.parse(r.remindAt) - start) < 60_000);
}

/**
 * The events worth saying: not ones already over, not mirrors of reminders, soonest first, at most
 * `limit`, each described for speech.
 */
export function upcomingSchedule(
  events: CalendarEvent[],
  reminders: { title: string; remindAt: string }[],
  now: Date,
  timeZone: string,
  limit = 5,
): SpokenEvent[] {
  const today = dayKey(now, timeZone);
  return events
    .filter((e) => (e.allDay ? e.end > today : Date.parse(e.end) > now.getTime()))
    .filter((e) => !mirrorsReminder(e, reminders))
    .sort((a, b) => {
      // All-day events lead their day, then timed ones in order.
      const key = (e: CalendarEvent) => (e.allDay ? Date.parse(`${e.start}T00:00:00Z`) : Date.parse(e.start));
      return key(a) - key(b);
    })
    .slice(0, limit)
    .map((e) => describeEvent(e, now, timeZone));
}

/** "A", "A and B", "A, B and C". */
export function joinList(items: string[]): string {
  if (items.length <= 1) return items.join("");
  return `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;
}
