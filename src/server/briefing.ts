import { groupAging, senderLabel } from "@/lib/aging";
import { formatWhen, greetingFor, hourIn, oneLine } from "@/lib/format";
import { joinList, upcomingSchedule, type CalendarEvent, type SpokenEvent } from "@/lib/overview";
import type { DashboardData } from "@/lib/types";
import { decrypt } from "./crypto";
import { loadDashboard } from "./dashboard";
import { generateText } from "./gemini";
import { getAccessToken, listCalendarEvents } from "./google";
import type { UserRecord } from "./repo/profiles";

// The spoken daily overview. Gemini phrases it; if Gemini is unavailable a plain template says the
// same thing, so the briefing never just fails.

/** How far ahead the overview looks on the calendar: the rest of today and all of tomorrow, roughly. */
const SCHEDULE_HOURS = 36;

interface BriefingFacts {
  greeting: string;
  name: string | null;
  role: string | null;
  connected: boolean;
  counts: { priority: number; team: number; hr: number; unread: number };
  digests: { priority: string; team: string; hr: string };
  /** Who the Priority mail is from, biggest senders first. */
  priorityFrom: { name: string; count: number }[];
  deadlines: { title: string; due: string | null }[];
  openTodos: number;
  /** Titles of the first few open to-dos. */
  todoTitles: string[];
  nextReminder: { title: string; when: string } | null;
  /** Unread Priority, My Team and HR emails about to be a week old (or already past it). */
  weekOld: { aboutToTurn: number; alreadyOver: number; oldest: { from: string; subject: string } | null };
  /**
   * What is on the Google Calendar in the next day and a half. "unavailable" means it could not be
   * read (not connected, permission, a slow answer): that is different from "clear", and the
   * briefing must not claim a clear calendar it never saw.
   */
  schedule: { state: "events" | "clear" | "unavailable"; events: SpokenEvent[] };
}

/** The calendar's events, or null if they could not be read. Never throws: the briefing goes on without them. */
async function fetchEvents(user: UserRecord, now: Date): Promise<CalendarEvent[] | null> {
  if (!user.googleRefreshTokenEnc) return null;
  try {
    const accessToken = await getAccessToken(decrypt(user.googleRefreshTokenEnc));
    return await listCalendarEvents(accessToken, now, new Date(now.getTime() + SCHEDULE_HOURS * 3_600_000));
  } catch (err) {
    console.warn("Briefing went on without the calendar:", err instanceof Error ? err.message : err);
    return null;
  }
}

function collectFacts(user: UserRecord, data: DashboardData, events: CalendarEvent[] | null, now = new Date()): BriefingFacts {
  const bucket = (id: string) => data.buckets.find((b) => b.bucket === id);
  const nextReminder = data.reminders.find((r) => new Date(r.remindAt) > now);
  const aging = groupAging(data.watched, now, user.timezone);
  const oldest = aging.upcoming[0]?.email;
  const spoken = events ? upcomingSchedule(events, data.reminders, now, user.timezone) : [];
  const openTodos = data.todos.filter((t) => t.status === "todo");
  return {
    greeting: greetingFor(hourIn(user.timezone, now)),
    name: user.name || null,
    role: user.role || null,
    connected: user.googleConnected,
    counts: {
      priority: bucket("priority")?.count ?? 0,
      team: bucket("team")?.count ?? 0,
      hr: bucket("hr")?.count ?? 0,
      unread: bucket("unread")?.count ?? 0,
    },
    digests: {
      priority: bucket("priority")?.digest ?? "",
      team: bucket("team")?.digest ?? "",
      hr: bucket("hr")?.digest ?? "",
    },
    priorityFrom: (bucket("priority")?.senders ?? [])
      .slice(0, 3)
      .map((s) => ({ name: oneLine(s.name || s.sender, 40), count: s.count })),
    deadlines: data.deadlines.slice(0, 3).map((d) => ({
      title: d.title,
      due: d.dueAt ? formatWhen(d.dueAt, user.timezone) : d.dueText,
    })),
    openTodos: openTodos.length,
    todoTitles: openTodos.slice(0, 4).map((t) => oneLine(t.title, 70)),
    nextReminder: nextReminder
      ? { title: nextReminder.title, when: formatWhen(nextReminder.remindAt, user.timezone) }
      : null,
    weekOld: {
      aboutToTurn: aging.upcoming.length,
      alreadyOver: aging.over.length,
      oldest: oldest ? { from: senderLabel(oldest.from), subject: oneLine(oldest.subject, 60) } : null,
    },
    schedule:
      events === null ? { state: "unavailable", events: [] } : { state: spoken.length ? "events" : "clear", events: spoken },
  };
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

function templateBriefing(f: BriefingFacts, deadlineCount: number): string {
  const hello = `${f.greeting}${f.name ? `, ${f.name}` : ""}.`;
  if (!f.connected && f.counts.priority + f.counts.unread === 0) {
    return `${hello} Connect Gmail and Calendar to see your priority mail and deadlines here.`;
  }
  const parts = [hello];
  if (f.counts.priority > 0) {
    const who = f.priorityFrom.map((p) => `${p.count} from ${p.name}`);
    parts.push(`You have ${plural(f.counts.priority, "priority email")}${who.length ? `: ${joinList(who)}.` : "."}`);
    if (f.digests.priority) parts.push(f.digests.priority);
  } else {
    parts.push("Nothing is marked priority.");
  }
  if (f.counts.unread > 0) parts.push(`${f.counts.unread} unread overall.`);
  if (f.weekOld.aboutToTurn > 0 && f.weekOld.oldest) {
    parts.push(
      `${plural(f.weekOld.aboutToTurn, "unread email")} ${f.weekOld.aboutToTurn === 1 ? "is" : "are"} about to be a week old. The oldest is from ${f.weekOld.oldest.from}: ${f.weekOld.oldest.subject}.`,
    );
  }
  if (deadlineCount > 0) {
    const first = f.deadlines[0];
    parts.push(
      `${plural(deadlineCount, "deadline")} detected. Nearest: ${first.title}${first.due ? `, ${first.due}` : ""}.`,
    );
  }
  if (f.schedule.state === "events") {
    parts.push(`On your calendar: ${joinList(f.schedule.events.slice(0, 3).map((e) => `${e.title} ${e.when}`))}.`);
  } else if (f.schedule.state === "clear") {
    parts.push("Nothing on your calendar for the next day and a half.");
  }
  if (f.openTodos > 0) {
    const shown = f.todoTitles.slice(0, 3);
    const more = f.openTodos - shown.length;
    parts.push(`${plural(f.openTodos, "open to-do")}: ${joinList(shown)}${more > 0 ? `, and ${more} more` : ""}.`);
  }
  if (f.nextReminder) parts.push(`Next reminder: ${f.nextReminder.title}, ${f.nextReminder.when}.`);
  return parts.join(" ");
}

const SYSTEM = `You write a short spoken briefing for a personal email dashboard. It is read aloud by a text-to-speech voice when the person opens the app each day.
Rules:
- At most 110 words, in plain spoken sentences. No markdown, bullet lists, emojis, URLs or symbols.
- Open with the greeting and the person's name if known.
- Then, in this order, using only what is present:
  1. Priority emails: how many, and who they are from (priorityFrom lists names with counts), with the gist from digests.priority.
  2. Unread emails about to be a week old (weekOld.aboutToTurn above zero: say how many, and name the oldest sender and subject).
  3. The nearest deadlines.
  4. The schedule. If schedule.state is "events", say what is on the calendar and when, soonest first, using each "when" text as given. If it is "clear", say the calendar is clear for the next day and a half. If it is "unavailable", do not mention the calendar at all.
  5. Open to-dos: say how many and name up to three from todoTitles. Then the next reminder.
- Mention team or HR mail only if it has something notable.
- If the account is not connected yet and nothing else exists, say one welcoming sentence suggesting they connect Gmail and Calendar.
- Use only the facts provided. Never invent senders, titles, dates or numbers. Say times the way a person would.`;

export async function composeBriefing(user: UserRecord, preloaded?: DashboardData): Promise<string> {
  const now = new Date();
  // The calendar is read while the dashboard loads, so asking for it adds no waiting of its own.
  const [data, events] = await Promise.all([preloaded ?? loadDashboard(user), fetchEvents(user, now)]);
  const facts = collectFacts(user, data, events, now);
  const fallback = templateBriefing(facts, data.deadlines.length);

  const hasSignal = facts.connected || data.todos.length > 0 || data.reminders.length > 0;
  if (!hasSignal) return fallback;

  try {
    return await generateText({
      system: SYSTEM,
      prompt: JSON.stringify({ ...facts, deadlineCount: data.deadlines.length }),
    });
  } catch (err) {
    console.warn("Briefing fell back to the template:", err instanceof Error ? err.message : err);
    return fallback;
  }
}
