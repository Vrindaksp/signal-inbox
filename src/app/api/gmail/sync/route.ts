import { isValidTimeZone } from "@/lib/format";
import { loadDashboard } from "@/server/dashboard";
import { handle, json } from "@/server/http";
import { getUserById, updateProfile } from "@/server/repo/profiles";
import { requireUser } from "@/server/session";
import { syncInbox } from "@/server/sync";

// Reading up to 150 emails from Gmail and triaging them with Gemini can take a while.
export const maxDuration = 60;

export const POST = handle(async (req: Request) => {
  let user = await requireUser();

  // Deadline times are resolved in the user's timezone, so the browser says which one it is with
  // the request. Right after connecting Gmail the dashboard's own timezone save may not have
  // landed yet, and a sync that guessed UTC would store every deadline at the wrong hour.
  const body: unknown = await req.json().catch(() => null);
  const timezone = body && typeof body === "object" ? (body as { timezone?: unknown }).timezone : undefined;
  if (typeof timezone === "string" && isValidTimeZone(timezone) && timezone !== user.timezone) {
    user = await updateProfile(user.id, { timezone });
  }

  const result = await syncInbox(user);
  // Reload the user so lastSyncedAt in the returned profile is fresh.
  const fresh = (await getUserById(user.id)) ?? user;
  return json({ ...result, dashboard: await loadDashboard(fresh) });
});
