import { z } from "zod";
import { handle, json, readJson } from "@/server/http";
import { createNote } from "@/server/repo/notes";
import { requireUser } from "@/server/session";

const CreateSchema = z.object({ content: z.string().trim().min(1).max(2000) });

export const POST = handle(async (req: Request) => {
  const user = await requireUser();
  const { content } = await readJson(req, CreateSchema);
  return json({ note: await createNote(user.id, content) }, { status: 201 });
});
