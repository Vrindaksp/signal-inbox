import { loadOverview, requireAdminViewer } from "@/server/admin";
import { handle, json } from "@/server/http";

export const dynamic = "force-dynamic";

/**
 * People, usage, access rules and recent activity; never any email content. Admins and
 * view-only reviewers may read it. Every change goes through routes that need a full admin.
 */
export const GET = handle(async () => {
  const viewer = await requireAdminViewer();
  return json(await loadOverview(viewer));
});
