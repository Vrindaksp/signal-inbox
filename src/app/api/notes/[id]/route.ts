import { handle, HttpError, json, parseId } from "@/server/http";
import { deleteNote } from "@/server/repo/notes";
import { requireUser } from "@/server/session";

export const DELETE = handle(async (_req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const user = await requireUser();
  const id = parseId((await params).id);
  if (!(await deleteNote(user.id, id))) throw new HttpError(404, "Note not found.", "not_found");
  return json({ ok: true });
});
