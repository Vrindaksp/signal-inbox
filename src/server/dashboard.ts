import type { DashboardData } from "@/lib/types";
import { listDigests } from "./repo/digests";
import { listDeadlines, listTodos } from "./repo/items";
import { listNotes } from "./repo/notes";
import { toPublicProfile, type UserRecord } from "./repo/profiles";
import { listReminders } from "./repo/reminders";
import { listRules } from "./repo/rules";
import { listWatched } from "./repo/watched";

/** Everything the dashboard shows, in one parallel round of queries. */
export async function loadDashboard(user: UserRecord): Promise<DashboardData> {
  const [buckets, deadlines, todos, reminders, notes, senderRules, watched] = await Promise.all([
    listDigests(user.id),
    listDeadlines(user.id),
    listTodos(user.id),
    listReminders(user.id),
    listNotes(user.id),
    listRules(user.id),
    listWatched(user.id),
  ]);
  return { profile: toPublicProfile(user), buckets, deadlines, todos, reminders, notes, senderRules, watched };
}
