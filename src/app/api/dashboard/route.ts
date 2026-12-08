import { loadDashboard } from "@/server/dashboard";
import { handle, json } from "@/server/http";
import { requireUser } from "@/server/session";

export const GET = handle(async () => {
  const user = await requireUser();
  return json(await loadDashboard(user));
});
