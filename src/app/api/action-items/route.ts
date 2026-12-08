import { z } from "zod";
import { handle, json, readJson } from "@/server/http";
import { createTodo } from "@/server/repo/items";
import { requireUser } from "@/server/session";
import { parseIso } from "@/server/time";

const CreateSchema = z.object({
  title: z.string().trim().min(1).max(200),
  dueAt: z.string().nullable().optional(),
});

/** Create a to-do. (Detected deadlines are created by /api/gmail/sync.) */
export const POST = handle(async (req: Request) => {
  const user = await requireUser();
  const body = await readJson(req, CreateSchema);
  const item = await createTodo(user.id, { title: body.title, dueAt: parseIso(body.dueAt)?.toISOString() ?? null });
  return json({ item }, { status: 201 });
});
