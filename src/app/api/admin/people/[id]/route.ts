import { z } from "zod";
import { removePerson, requireAdmin, setPersonPaused } from "@/server/admin";
import { handle, json, parseId, readJson } from "@/server/http";

const PauseSchema = z.object({ paused: z.boolean() });

/** Pause or restore a person's access. */
export const PATCH = handle(async (req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const admin = await requireAdmin();
  const id = parseId((await params).id);
  const { paused } = await readJson(req, PauseSchema);
  await setPersonPaused(admin, id, paused);
  return json({ ok: true, paused });
});

/** Remove a person: deletes everything stored about them and withdraws their Gmail grant. */
export const DELETE = handle(async (_req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const admin = await requireAdmin();
  const id = parseId((await params).id);
  return json({ ok: true, ...(await removePerson(admin, id)) });
});
