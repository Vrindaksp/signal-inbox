import { handle, HttpError, json } from "@/server/http";
import { hideWatched } from "@/server/repo/watched";
import { requireUser } from "@/server/session";

/** Stop reminding the person about one email. DELETE /api/watched/<gmail message id>. */
export const DELETE = handle(async (_req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const user = await requireUser();
  const id = (await params).id;
  // Gmail message ids are short hex strings; refuse anything else before it reaches the database.
  if (!/^[A-Za-z0-9_-]{1,64}$/.test(id)) throw new HttpError(400, "Invalid email id.", "invalid_id");
  if (!(await hideWatched(user.id, id))) throw new HttpError(404, "That email is not on your list.", "not_found");
  return json({ ok: true });
});
