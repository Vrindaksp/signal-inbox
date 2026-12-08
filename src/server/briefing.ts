import { groupAging, senderLabel } from "@/lib/aging";
import { formatWhen, greetingFor, hourIn, oneLine } from "@/lib/format";
import type { DashboardData } from "@/lib/types";
import { loadDashboard } from "./dashboard";
import { generateText } from "./gemini";
import type { UserRecord } from "./repo/profiles";

// The spoken dashboard briefing. Gemini phrases it; if Gemini is unavailable a
// plain template says the same thing, so the briefing never just fails.

interface BriefingFacts {
  greeting: string;
  name: string | null;
  role: string | null;
  connected: boolean;
  counts: { priority: number; team: number; hr: number; unread: number };
  digests: { priority: string; team: string; hr: string };
  deadlines: { title: string; due: string | null }[];
  openTodos: number;
  nextReminder: { title: string; when: string } | null;
  /** Unread Priority, My Team and HR emails about to be a week old (or already past it). */
  weekOld: { aboutToTurn: number; alreadyOver: number; oldest: { from: string; subject: string } | null };
}

function collectFacts(user: UserRecord, data: DashboardData, now = new Date()): BriefingFacts {
  const bucket = (id: string) => data.buckets.find((b) => b.bucket === id);
  const nextReminder = data.reminders.find((r) => new Date(r.remindAt) > now);
  const aging = groupAging(data.watched, now, user.timezone);
  const oldest = aging.upcoming[0]?.email;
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
    deadlines: data.deadlines.slice(0, 3).map((d) => ({
      title: d.title,
      due: d.dueAt ? formatWhen(d.dueAt, user.timezone) : d.dueText,
    })),
    openTodos: data.todos.filter((t) => t.status === "todo").length,
    nextReminder: nextReminder
      ? { title: nextReminder.title, when: formatWhen(nextReminder.remindAt, user.timezone) }
      : null,
    weekOld: {
      aboutToTurn: aging.upcoming.length,
      alreadyOver: aging.over.length,
      oldest: oldest ? { from: senderLabel(oldest.from), subject: oneLine(oldest.subject, 60) } : null,
    },
  };
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

function templateBriefing(f: BriefingFacts, deadlineCount: number): string {
  const hello = `${f.greeting}${f.name ? `, ${f.name}` : ""}.`;
  if (!f.connected && f.counts.priority + f.counts.unread === 0) {
    return `${hello} Connect Gmail and Calendar to see your priority mail and deadlines here.`;
  }
  const parts = [hello];
  parts.push(
    f.counts.priority > 0
      ? `You have ${plural(f.counts.priority, "priority email")}${f.digests.priority ? `: ${f.digests.priority}` : "."}`
      : "Nothing is marked priority.",
  );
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
  if (f.openTodos > 0) parts.push(`${plural(f.openTodos, "open to-do")}.`);
  if (f.nextReminder) parts.push(`Next reminder: ${f.nextReminder.title}, ${f.nextReminder.when}.`);
  return parts.join(" ");
}

const SYSTEM = `You write a short spoken briefing for a personal email dashboard. It will be read aloud by a text-to-speech voice.
Rules:
- At most 75 words, in plain spoken sentences. No markdown, bullet lists, emojis, URLs or symbols.
- Open with the greeting and the person's name if known.
- Lead with what matters most: priority emails, then unread emails about to be a week old (weekOld.aboutToTurn above zero: say how many, and name the oldest sender and subject), then the nearest deadlines, then open to-dos or the next reminder. Mention team or HR mail only if it has something notable.
- If the account is not connected yet and nothing else exists, say one welcoming sentence suggesting they connect Gmail and Calendar.
- Use only the facts provided. Never invent senders, dates or numbers. Say times the way a person would.`;

export async function composeBriefing(user: UserRecord, preloaded?: DashboardData): Promise<string> {
  const data = preloaded ?? (await loadDashboard(user));
  const facts = collectFacts(user, data);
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
