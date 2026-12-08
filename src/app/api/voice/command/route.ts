import { z } from "zod";
import { handle, json, readJson } from "@/server/http";
import { requireUser } from "@/server/session";
import { runVoiceCommand } from "@/server/voice";

const BodySchema = z.object({ text: z.string().trim().min(1).max(500) });

/**
 * Gemini parses the command into ADD_TODO / ADD_REMINDER / ADD_NOTE /
 * SWITCH_THEME / READ_BRIEFING, and the server executes it.
 */
export const POST = handle(async (req: Request) => {
  const user = await requireUser();
  const { text } = await readJson(req, BodySchema);
  return json(await runVoiceCommand(user, text));
});
