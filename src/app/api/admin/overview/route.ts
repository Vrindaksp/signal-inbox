import { loadOverview, requireAdmin } from "@/server/admin";
import { handle, json } from "@/server/http";

export const dynamic = "force-dynamic";

/** People, usage, access rules and recent activity. Admins only; never any email content. */
export const GET = handle(async () => {
  const admin = await requireAdmin();
  return json(await loadOverview(admin));
});
