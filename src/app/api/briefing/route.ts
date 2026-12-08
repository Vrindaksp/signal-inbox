import { composeBriefing } from "@/server/briefing";
import { handle, json } from "@/server/http";
import { requireUser } from "@/server/session";

/** The text of the spoken briefing. The browser reads it aloud with speechSynthesis. */
export const GET = handle(async () => {
  const user = await requireUser();
  return json({ text: await composeBriefing(user) });
});
