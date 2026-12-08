import { z } from "zod";
import { handle, HttpError, json, parseId, readJson } from "@/server/http";
import { deleteItem, updateItem } from "@/server/repo/items";
import { requireUser } from "@/server/session";

type Ctx = { params: Promise<{ id: string }> };

const PatchSchema = z.object({
  // "todo" is "Move to To-Do" for a detected deadline; "dismissed" hides it.
  status: z.enum(["todo", "done", "dismissed"]).optional(),
  title: z.string().trim().min(1).max(200).optional(),
});

export const PATCH = handle(async (req: Request, { params }: Ctx) => {
  const user = await requireUser();
  const id = parseId((await params).id);
  const patch = await readJson(req, PatchSchema);
  const item = await updateItem(user.id, id, patch);
  if (!item) throw new HttpError(404, "Item not found.", "not_found");
  return json({ item });
});

export const DELETE = handle(async (_req: Request, { params }: Ctx) => {
  const user = await requireUser();
  const id = parseId((await params).id);
  if (!(await deleteItem(user.id, id))) throw new HttpError(404, "Item not found.", "not_found");
  return json({ ok: true });
});
