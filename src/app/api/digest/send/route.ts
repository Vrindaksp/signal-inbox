import { sendDigestEmail } from "@/server/digest-email";
import { handle, json } from "@/server/http";
import { requireUser } from "@/server/session";

/** Email the user's digest (bucket summaries, deadlines, to-dos) through Resend. */
export const POST = handle(async () => {
  const user = await requireUser();
  const { to } = await sendDigestEmail(user);
  return json({ ok: true, to });
});
