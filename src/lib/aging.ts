// "This email is about to be a week old": pure date logic shared by the server (briefing, digest
// email) and the browser (the card). No Node-only imports.

import type { BucketId, WatchedEmail } from "./types";

/** Unread mail in these buckets is watched. Newsletters, social, promotions and spam never are. */
export const WATCH_BUCKETS = ["priority", "team", "hr"] as const satisfies readonly BucketId[];

/** An email counts as "a week old" on its 7th calendar day. */
export const WEEK_DAYS = 7;

/** The warning starts this many days before the 7th day: two days out, then tomorrow, then today. */
export const HEADS_UP_DAYS = 2;

const DAY_MS = 86_400_000;

/** The calendar day (as a day number) a moment falls on in a time zone. */
function dayNumber(date: Date, timeZone: string): number {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" })
    .format(date)
    .split("-")
    .map(Number);
  return Math.floor(Date.UTC(parts[0], parts[1] - 1, parts[2]) / DAY_MS);
}

/** Whole calendar days since an email arrived, in the person's time zone (arrived yesterday = 1). */
export function ageInDays(receivedAt: string, now: Date, timeZone: string): number {
  const received = new Date(receivedAt);
  if (Number.isNaN(received.getTime())) return 0;
  return Math.max(0, dayNumber(now, timeZone) - dayNumber(received, timeZone));
}

export type AgingKind = "soon" | "today" | "over";

export interface AgingState {
  kind: AgingKind;
  /** Calendar days old right now. */
  age: number;
  /** "7 days old tomorrow", "7 days old today", "9 days old". */
  label: string;
}

/** Where an email stands against the 7-day mark, or null while it is too young to mention. */
export function agingState(receivedAt: string, now: Date, timeZone: string): AgingState | null {
  const age = ageInDays(receivedAt, now, timeZone);
  if (age > WEEK_DAYS) return { kind: "over", age, label: `${age} days old` };
  if (age === WEEK_DAYS) return { kind: "today", age, label: "7 days old today" };
  const daysLeft = WEEK_DAYS - age;
  if (daysLeft > HEADS_UP_DAYS) return null;
  return { kind: "soon", age, label: daysLeft === 1 ? "7 days old tomorrow" : `7 days old in ${daysLeft} days` };
}

export interface AgingEntry {
  email: WatchedEmail;
  state: AgingState;
}

export interface AgingGroups {
  /** Turning 7 days old within the heads-up window, or today. Oldest first. */
  upcoming: AgingEntry[];
  /** Already past 7 days. Oldest first. */
  over: AgingEntry[];
}

export function groupAging(emails: WatchedEmail[], now: Date, timeZone: string): AgingGroups {
  const upcoming: AgingEntry[] = [];
  const over: AgingEntry[] = [];
  for (const email of emails) {
    const state = agingState(email.receivedAt, now, timeZone);
    if (!state) continue;
    (state.kind === "over" ? over : upcoming).push({ email, state });
  }
  const oldestFirst = (a: AgingEntry, b: AgingEntry) => b.state.age - a.state.age || a.email.receivedAt.localeCompare(b.email.receivedAt);
  return { upcoming: upcoming.sort(oldestFirst), over: over.sort(oldestFirst) };
}

/** "Dana Lee <dana@x.com>" -> "Dana Lee"; a bare address stays as it is. */
export function senderLabel(from: string): string {
  const named = from.match(/^\s*"?([^"<]+?)"?\s*<[^>]+>\s*$/);
  return (named?.[1] ?? from).trim() || from;
}

/** A Gmail link that opens one message, in the right account when several are signed in. */
export function gmailMessageUrl(accountEmail: string | null, messageId: string): string {
  const account = accountEmail ? encodeURIComponent(accountEmail) : "0";
  return `https://mail.google.com/mail/u/${account}/#all/${encodeURIComponent(messageId)}`;
}
