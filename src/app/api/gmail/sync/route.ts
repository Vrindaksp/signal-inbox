import { loadDashboard } from "@/server/dashboard";
import { handle, json } from "@/server/http";
import { getUserById } from "@/server/repo/profiles";
import { requireUser } from "@/server/session";
import { syncInbox } from "@/server/sync";

// Triaging 40 emails with Gemini can take a while.
export const maxDuration = 60;

export const POST = handle(async () => {
  const user = await requireUser();
  const result = await syncInbox(user);
  // Reload the user so lastSyncedAt in the returned profile is fresh.
  const fresh = (await getUserById(user.id)) ?? user;
  return json({ ...result, dashboard: await loadDashboard(fresh) });
});
