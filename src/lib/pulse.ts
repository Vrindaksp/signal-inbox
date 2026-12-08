import { formatWhen } from "./format";
import type { Hue } from "./hues";
import type { ActionItem, DashboardData } from "./types";

/** One honest sentence about how busy things are, plus the next thing due. Pure code: no AI. */
export interface Pulse {
  hue: Hue;
  label: string;
  line: string;
  next: string | null;
}

const DAY = 86_400_000;
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export function computePulse(data: DashboardData, now = Date.now()): Pulse {
  const { profile } = data;
  const countOf = (id: string) => data.buckets.find((b) => b.bucket === id)?.count ?? 0;
  const priority = countOf("priority");
  const unread = countOf("unread");

  // Open work with a date: deadlines found in email plus your own unfinished to-dos.
  const dated: ActionItem[] = [...data.deadlines, ...data.todos.filter((t) => t.status === "todo")].filter(
    (item) => item.dueAt,
  );
  const dueMs = (item: ActionItem) => new Date(item.dueAt!).getTime();
  const overdue = dated.filter((item) => dueMs(item) < now);
  const soon = dated.filter((item) => dueMs(item) >= now && dueMs(item) < now + 2 * DAY);
  const upcoming = dated.filter((item) => dueMs(item) >= now).sort((a, b) => dueMs(a) - dueMs(b))[0];
  const next = upcoming ? `${upcoming.title} · ${formatWhen(upcoming.dueAt!, profile.timezone)}` : null;

  if (!profile.googleConnected && dated.length === 0 && priority === 0) {
    return { hue: "steel", label: "Not set up", line: "Connect Gmail to see what needs you.", next };
  }
  if (overdue.length > 0) {
    const line = `${plural(overdue.length, "item is", "items are")} overdue. Start there.`;
    return { hue: "alert", label: "Overdue", line, next };
  }
  if (soon.length > 0 || priority > 0) {
    const parts = [
      soon.length > 0 ? `${plural(soon.length, "thing is", "things are")} due within 2 days` : "",
      priority > 0 ? `${plural(priority, "priority email", "priority emails")} waiting` : "",
    ].filter(Boolean);
    return { hue: "cobalt", label: "Busy", line: `${parts.join(" and ")}.`, next };
  }
  if (unread > 0) {
    return { hue: "aqua", label: "Light", line: `Nothing urgent. ${unread} unread to skim.`, next };
  }
  return { hue: "teal", label: "Calm", line: "Nothing urgent. All clear.", next };
}
