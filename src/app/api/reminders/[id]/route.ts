import { handle, HttpError, json, parseId } from "@/server/http";
import { deleteReminder } from "@/server/repo/reminders";
import { requireUser } from "@/server/session";

export const DELETE = handle(async (_req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const user = await requireUser();
  const id = parseId((await params).id);
  if (!(await deleteReminder(user.id, id))) throw new HttpError(404, "Reminder not found.", "not_found");
  return json({ ok: true });
});
