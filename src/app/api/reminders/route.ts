import { z } from "zod";
import { handle, HttpError, json, readJson } from "@/server/http";
import { addReminder } from "@/server/reminders";
import { requireUser } from "@/server/session";
import { parseIso } from "@/server/time";

const CreateSchema = z.object({
  title: z.string().trim().min(1).max(200),
  remindAt: z.string(),
  /** Set when "Add to Calendar" is clicked on a detected deadline. */
  actionItemId: z.uuid().optional(),
  description: z.string().max(500).optional(),
});

export const POST = handle(async (req: Request) => {
  const user = await requireUser();
  const body = await readJson(req, CreateSchema);
  const remindAt = parseIso(body.remindAt);
  if (!remindAt) throw new HttpError(400, "remindAt must be a valid date and time.", "invalid_body");

  const result = await addReminder(user, {
    title: body.title,
    remindAt,
    actionItemId: body.actionItemId,
    description: body.description,
  });
  return json(result, { status: 201 });
});
